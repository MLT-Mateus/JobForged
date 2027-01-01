-- JobForged private room control. Loaded on the main MUC component only.
-- HTTP is internal, HMAC authenticated and replay bounded; no administrative XMPP credentials.
local json = require 'cjson.safe';
local hashes = require 'util.hashes';
local st = require 'util.stanza';
local jid = require 'util.jid';
local http = require 'net.http';
local async = require 'util.async';
local util = module:require 'util';
local muc = module:depends('muc');
module:depends('http');
local key_file = assert(io.open('/config/jbfd-control.key', 'r'));
local key = key_file:read('*a'):gsub('%s+$', ''); key_file:close();
assert(#key >= 64, 'Missing private control key');
local store = assert(module:open_store('jbfd_rooms', 'keyval'));
local nonces = {};
local connections = {};
-- The bridge's own limit is per conference. Reserve a shared budget here,
-- including people waiting in the lobby, before completing native admission.
local max_connections = math.max(1, math.min(12, module:get_option_number('jbfd_max_connections', 6)));
local admission_url = assert(module:get_option_string('jbfd_admission_url'), 'Missing admission endpoint');
local application_host = assert(module:get_option_string('jbfd_application_host'), 'Missing application hostname');
assert(application_host == 'test.jobforged.com' or application_host == 'jobforged.com', 'Unexpected application hostname');

local function admission(user, room, phase, continuation, protected, callback)
    local body = json.encode({ticketId=user.ticketId; room=room; phase=phase;
        continuation=continuation or false; protected=protected == true; timestamp=os.time();});
    local finished = false;
    local function finish(allowed)
        if finished then return; end
        finished = true; callback(allowed);
    end
    http.request(admission_url, {method='POST'; body=body;
        headers={['Content-Type']='application/json'; ['x-jbfd-signature']=hashes.hmac_sha256(key,body,true);
            ['x-forwarded-host']=application_host; ['x-forwarded-proto']='https';};},
        function(data, code)
            local value = code == 200 and json.decode(data);
            if code ~= 200 then module:log('warn', 'JBFD admission backend HTTP %s', tostring(code)); end
            finish(value and value.allowed == true or false);
        end);
    module:add_timer(4, function() finish(false); end);
end

local function valid_room(value)
    return type(value) == 'string' and #value == 66 and value:match('^jf%x+$');
end

local function read(name)
    if not valid_room(name) then return nil; end
    return store:get(name);
end

local function save(name, data)
    assert(store:set(name, data), 'Room control persistence unavailable');
end

local function room_for(name)
    return muc.get_room_from_jid(name .. '@' .. module.host);
end

local function protect(room, enabled)
    if enabled and not room:get_members_only() then
        prosody.events.fire_event('create-lobby-room', {room=room; skip_display_name_check=false;});
    elseif not enabled and room:get_members_only() then
        room:set_members_only(false);
        prosody.events.fire_event('destroy-lobby-room', {room=room;});
    end
    return not enabled or room:get_members_only();
end

local function count(room)
    local participants = 0;
    if room then for _, occupant in room:each_occupant() do
        if not util.is_admin(occupant.bare_jid) then participants = participants + 1; end
    end end
    return participants;
end

local function state(name)
    local record = read(name);
    if not record then return {room=name; known=false;}; end
    local room = room_for(name);
    return {room=name; known=true; revision=record.revision; closed=record.closed;
        protected=record.protected and (not room or room:get_members_only()) or false; participants=count(room);
        startedAt=record.startedAt; endedAt=record.endedAt;};
end

local function reject(event)
    if event.origin and event.origin.send then
        event.origin.send(st.error_reply(event.stanza, 'auth', 'forbidden', 'Meeting access unavailable'));
    end
    return true;
end

local function active_connections()
    local active = 0;
    for real_jid, connection in pairs(connections) do
        local current = read(connection.room);
        if connection.origin.destroyed or not current or current.closed
            or (not connection.entered and os.time()-connection.created>900) then
            connections[real_jid] = nil;
        else active = active + 1; end
    end
    return active;
end

local function reserve(event, name, user)
    -- Called after the asynchronous backend check. Counting and reserving do
    -- not yield, so two concurrent admissions cannot both take the last slot.
    local active = active_connections();
    local real_jid = event.stanza.attr.from;
    local previous = connections[real_jid];
    if previous and previous.origin == event.origin and previous.user.ticketId == user.ticketId then return true; end
    if previous or active >= max_connections then
        event.origin.send(st.error_reply(event.stanza, 'cancel', 'service-unavailable', 'Meeting capacity reached'));
        return false;
    end
    connections[real_jid] = {origin=event.origin; user=user; room=name; created=os.time();};
    return true;
end

local function guard(event, creating)
    if util.is_admin(event.stanza.attr.from) then return; end
    local name = jid.node(event.room.jid);
    local record = read(name);
    local user = event.origin and event.origin.jitsi_meet_context_user;
    local user_revision = user and type(user.meetingRevision) == 'number' and user.meetingRevision or nil;
    local previous = connections[event.stanza.attr.from];
    local continuation = previous and previous.origin == event.origin and previous.user.ticketId == (user and user.ticketId);
    if not record or record.closed or not (event.origin and event.origin.auth_token) or not user
        or user_revision ~= record.revision
        or user.companyId ~= record.companyId
        or type(user.expiresAt) ~= 'number' or (user.expiresAt < os.time() and not continuation)
        or type(user.ticketId) ~= 'string' then
        module:log('warn', 'JBFD admission rejected: record=%s closed=%s token=%s user=%s scope=%s expiry=%s ticket=%s',
            tostring(record ~= nil), tostring(record and record.closed), tostring(event.origin and event.origin.auth_token ~= nil), tostring(user ~= nil),
            tostring(record and user and user_revision == record.revision and user.companyId == record.companyId),
            tostring(user and type(user.expiresAt) == 'number' and (user.expiresAt >= os.time() or continuation)), tostring(user and type(user.ticketId) == 'string'));
        return reject(event);
    end
    local moderator = user.moderator == true or user.moderator == 'true';
    if creating and not moderator then return reject(event); end
    local wait, done = async.waiter(); local allowed = false;
    admission(user,name,'join',continuation,record.protected,function(value) allowed=value; done(); end); wait();
    -- The room may have been ended while the admission request was in flight.
    record = read(name);
    if not allowed or not record or record.closed or record.revision ~= user_revision then
        module:log('warn', 'JBFD admission denied after backend check: allowed=%s current=%s', tostring(allowed), tostring(record and not record.closed and record.revision == user_revision));
        return reject(event);
    end
    if event.occupant and not protect(event.room, record.protected) then return reject(event); end
    if not reserve(event, name, user) then return true; end
    if event.occupant and event.is_first_session ~= false then
        if moderator then
            event.room:set_affiliation(true, event.occupant.bare_jid, 'owner');
        elseif not record.protected then
            event.room:set_affiliation(true, event.occupant.bare_jid, 'member');
        end
    end
end
module:hook('muc-room-pre-create', function(event) return guard(event, true); end, 100);
module:hook('muc-occupant-pre-join', guard, 100);

module:hook('muc-occupant-joined', function(event)
    local name = jid.node(event.room.jid);
    for real_jid, connection in pairs(connections) do
        if connection.room == name and jid.bare(real_jid) == event.occupant.bare_jid then connection.entered = true; end
    end
    local record = read(name);
    if record and not record.closed and not record.startedAt and not util.is_admin(event.occupant.bare_jid) then
        record.startedAt = os.time(); save(name, record);
    end
end);

module:hook('muc-occupant-left', function(event)
    local name = jid.node(event.room.jid);
    for real_jid, connection in pairs(connections) do
        if connection.room == name and jid.bare(real_jid) == event.occupant.bare_jid then connections[real_jid] = nil; end
    end
end);

-- Revalidate native sessions and company permissions during a call. No cookie,
-- identity-provider token or administrative credential reaches a browser frame.
module:add_timer(15, function()
    for real_jid, connection in pairs(connections) do
        local room = room_for(connection.room);
        local occupant = room and room:get_occupant_by_real_jid(real_jid);
        if occupant then connection.entered = true; end
        if connection.origin.destroyed or (connection.entered and not occupant)
            or (not connection.entered and os.time()-connection.created>900) then
            connections[real_jid] = nil;
        else
            local current = read(connection.room);
            admission(connection.user,connection.room,'heartbeat',true,current and current.protected,function(allowed)
                if not allowed then
                    connections[real_jid] = nil;
                    if occupant then room:set_role(true,occupant.nick,nil,'Acesso encerrado'); end
                    if connection.origin.close then connection.origin.close({condition='not-authorized';}); end
                end
            end);
        end
    end
    return 15;
end);

module:hook('muc-room-destroyed', function(event)
    local name = jid.node(event.room.jid);
    local record = read(name);
    -- Native endConference is distinct from an empty room / network disconnect.
    if record and event.reason == 'The meeting has been terminated' then
        record.closed = true; record.endedAt = os.time(); save(name, record);
    end
end, 5);

local function handle(event)
    local request = event.request;
    local body = request.body or '';
    if #body > 16384 then return 413; end
    local signature = request.headers.x_jbfd_signature or '';
    if #signature ~= 64 or not hashes.equals(signature, hashes.hmac_sha256(key, body, true)) then return 403; end
    local payload = json.decode(body);
    if type(payload) ~= 'table' or type(payload.timestamp) ~= 'number'
        or math.abs(os.time()-payload.timestamp) > 30 or type(payload.nonce) ~= 'string'
        or #payload.nonce ~= 32 or not payload.nonce:match('^%x+$') then return 400; end
    local now = os.time();
    for nonce, expires in pairs(nonces) do if expires < now then nonces[nonce] = nil; end end
    if nonces[payload.nonce] then return 409; end
    nonces[payload.nonce] = now + 65;
    if payload.operation == 'health' then
        return {headers={content_type='application/json'}; body=json.encode({ok=true; protocol=1; activeConnections=active_connections(); maxConnections=max_connections;});};
    end
    if not valid_room(payload.room) then return 400; end
    local name = payload.room;
    local record = read(name);
    if payload.operation == 'open' or payload.operation == 'end' then
        if type(payload.revision) ~= 'number' or payload.revision < 1
            or payload.revision ~= math.floor(payload.revision) then return 400; end
        if record and payload.revision < record.revision then return 409; end
        if payload.operation == 'open' then
            if type(payload.companyId) ~= 'string' or #payload.companyId ~= 36
                or type(payload.protected) ~= 'boolean' then return 400; end
            if record and (record.companyId ~= payload.companyId
                or (record.closed and payload.revision <= record.revision)) then return 409; end
            local previous = record;
            record = {companyId=payload.companyId; revision=payload.revision; protected=payload.protected or previous and previous.protected or false;
                closed=false; startedAt=previous and previous.startedAt;};
            save(name, record);
            local room = room_for(name); if room and not protect(room, record.protected) then return 503; end
        else
            record = record or {};
            record.revision = payload.revision; record.closed = true; record.endedAt = os.time();
            -- Persist denial before destroying the live room: old JWTs cannot recreate it.
            save(name, record);
            local room = room_for(name);
            if room then room:destroy(nil, 'Meeting ended by JobForged'); end
            if room_for(name) then return 503; end
        end
    elseif payload.operation ~= 'status' then return 400; end
    return {headers={content_type='application/json'; cache_control='no-store'}; body=json.encode(state(name));};
end

module:provides('http', {default_path='jbfd-control'; route={POST=handle;};});
