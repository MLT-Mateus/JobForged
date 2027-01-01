-- Run in the same official Lua 5.4/Prosody image; no network or real secret.
local json = require 'cjson.safe';
local hooks, timers, sent, requests = {}, {}, 0, 0;
local company = '85000000-0000-4000-8000-000000000011';
local name = 'jf' .. string.rep('a', 64);
local record = {companyId=company;revision=1;closed=false;protected=false;};
local allow, after_request, control, lobby_works = true, nil, nil, true;
package.preload['util.hashes'] = function() return {hmac_sha256=function() return string.rep('b',64); end;equals=function(a,b) return a==b; end;}; end;
package.preload['util.stanza'] = function() return {error_reply=function() return {}; end;}; end;
package.preload['util.jid'] = function() return {node=function(value) return value:match('^([^@]+)'); end;bare=function(value) return value:match('^([^/]+)'); end;}; end;
package.preload['util.async'] = function() return {waiter=function() return function() end,function() end; end;}; end;
package.preload['net.http'] = function() return {request=function(_, options, callback)
    requests=requests+1;
    assert(options.headers['x-forwarded-host']=='test.jobforged.com');
    assert(options.headers['x-forwarded-proto']=='https');
    if after_request then after_request(); end
    callback(json.encode({allowed=allow}),200);
end;}; end;
local room = {jid=name..'@muc.meet.test.jobforged.com';members=false;get_members_only=function(self) return self.members; end;set_members_only=function(self,value) self.members=value; end;set_affiliation=function() end;each_occupant=function() return next,{}; end;};
module = {host='muc.meet.test.jobforged.com'};
function module:require() return {is_admin=function(value) return value=='focus@auth.fixture'; end;}; end
function module:depends(key) if key=='muc' then return {get_room_from_jid=function() return room; end;}; end return {}; end
function module:open_store() return {get=function() return record; end;set=function(_,_,value) record=value;return true; end;}; end
function module:get_option_string(key) return key=='jbfd_application_host' and 'test.jobforged.com' or 'http://app.fixture/api/meetings/provider/admit'; end
function module:get_option_number(_, default) return default; end
function module:add_timer(_, callback) table.insert(timers,callback); end
function module:hook(key, callback) hooks[key]=callback; end
function module:provides(_, options) control=options.route.POST; end
function module:log() end
prosody = {events={fire_event=function(kind,event) if lobby_works then event.room.members=kind=='create-lobby-room'; end end;}};
local original_open = io.open;
io.open = function(path, mode)
    if path=='/config/jbfd-control.key' then return {read=function() return string.rep('b',64); end;close=function() end;}; end
    return original_open(path,mode);
end
dofile('deploy/jitsi/mod_jbfd_control.lua');io.open=original_open;
local user={meetingRevision=json.decode('1.0');companyId=company;expiresAt=os.time()+120;ticketId='85000000-0000-4000-8000-000000000001';moderator=false;};
assert(math.type(record.revision)=='integer' and math.type(user.meetingRevision)=='float');
assert(tostring(record.revision)~=tostring(user.meetingRevision),'Fixture must reproduce serialized numeric representations');
local event={origin={auth_token='fixture';jitsi_meet_context_user=user;send=function() sent=sent+1; end;};room=room;
    stanza={attr={from='qa@auth.fixture/resource'}};occupant={bare_jid='qa@auth.fixture'};};
local guard=hooks['muc-occupant-pre-join'];
assert(guard(event)==nil and sent==0 and requests==1,'Equivalent numeric revision denied');
assert(hooks['muc-room-pre-create'](event)==true and requests==1,'Non-moderator created a room');
user.meetingRevision=2;assert(guard(event)==true and requests==1,'Wrong revision admitted');
user.meetingRevision=1;user.companyId='other-company';assert(guard(event)==true and requests==1,'Wrong company admitted');
user.companyId=company;allow=false;assert(guard(event)==true and requests==2,'Backend denial ignored');
allow=true;after_request=function() record.closed=true; end;
assert(guard(event)==true and requests==3,'Room closed during admission was admitted');
record.closed=false;after_request=nil;
local function open(protected, nonce)
    return control({request={headers={x_jbfd_signature=string.rep('b',64)};body=json.encode({operation='open';room=name;companyId=company;revision=1;protected=protected;timestamp=os.time();nonce=string.format('%032x',nonce);});}});
end
assert(json.decode(open(true,1).body).protected==true,'Lobby not enabled');
assert(json.decode(open(false,2).body).protected==true,'Late open request disabled the lobby');
room.members=false;lobby_works=false;user.moderator=true;
assert(guard(event)==true,'Guest admission remained possible when lobby activation failed');
lobby_works=true;record.protected=false;room.members=false;
local fixtures={event};
local function participant(index)
    local bare='qa'..index..'@auth.fixture';
    return {origin={auth_token='fixture';jitsi_meet_context_user={meetingRevision=1;companyId=company;expiresAt=os.time()+120;ticketId='ticket-'..index;moderator=true;};send=function() sent=sent+1; end;};
        room={jid=('jf'..string.rep(index%2==0 and 'c' or 'd',64))..'@muc.meet.test.jobforged.com';get_members_only=room.get_members_only;set_members_only=room.set_members_only;set_affiliation=function() end;};
        stanza={attr={from=bare..'/resource'}};occupant={bare_jid=bare};};
end
for index=2,6 do local fixture=participant(index);assert(guard(fixture)==nil,'Shared budget rejected a free slot');fixtures[index]=fixture; end
assert(guard(event)==nil,'Repeated creator/pre-join consumed a second slot');
local seventh=participant(7);assert(guard(seventh)==true,'Seventh participant admitted across rooms');
hooks['muc-occupant-joined'](fixtures[2]);hooks['muc-occupant-left'](fixtures[2]);
assert(guard(seventh)==nil,'Leaving did not release shared capacity');
fixtures[3].origin.destroyed=true;
local eighth=participant(8);allow=false;assert(guard(eighth)==true,'Backend denial ignored at capacity boundary');allow=true;
assert(guard(eighth)==nil,'Denied admission consumed capacity or destroyed origin was retained');
assert(guard(participant(9))==true,'Lobby/pending admissions did not consume shared capacity');
print('Prosody control: numeric scope, canonical callback, backend denial, concurrent end, monotonic lobby and creator authorization passed');
print('Shared capacity: six across rooms, idempotent reservation, lobby budget, immediate leave, destroyed origin and denied admission passed');
