import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { emailTemplates, renderEmailHtml, resolveEmailTheme } from "../app/design-system/email-template-catalog.ts";

test("company welcome email escapes personalized text and keeps a safe HTTPS CTA", () => {
  const html = renderEmailHtml("company-welcome", "light", false, {}, {
    FIRST_NAME: "<Mateus>",
    COMPANY_NAME: "A & B \"RH\"",
    APP_URL: "https://test.jobforged.com/app/home?source=welcome&mode=free",
  });

  assert.match(html, /Olá, &lt;Mateus&gt;\./);
  assert.match(html, /A &amp; B &quot;RH&quot;/);
  assert.match(html, /href="https:\/\/test\.jobforged\.com\/app\/home\?source=welcome&amp;mode=free"/);
  assert.doesNotMatch(html, /<Mateus>/);
});

test("company welcome email does not allow unsafe CTA URL schemes", () => {
  const html = renderEmailHtml("company-welcome", "light", false, {}, {
    FIRST_NAME: "Mateus",
    COMPANY_NAME: "JobForged",
    APP_URL: "javascript:alert(1)",
  });

  assert.match(html, /href="#"/);
  assert.doesNotMatch(html, /href="javascript:/);
});

test("email theme defaults to light and respects a saved dark preference", () => {
  assert.equal(resolveEmailTheme(undefined), "light");
  assert.equal(resolveEmailTheme("light"), "light");
  assert.equal(resolveEmailTheme("dark"), "dark");
});

test("password recovery template uses branded typography and a button-style CTA", () => {
  const html = renderEmailHtml("password-recovery", "light");

  assert.match(html, /font-family:'Montserrat Variable', 'Montserrat', 'Arial', sans-serif;/);
  assert.match(html, /font-family:'Open Sans Variable', 'Open Sans', 'Arial', sans-serif;/);
  assert.match(html, /display:inline-block;min-height:40px;box-sizing:border-box;padding:11px 15px/);
  assert.match(html, /border-radius:10px;background-color:#dff5f2;color:#087a76/);
  assert.match(html, /href="\{\{ \.SiteURL \}\}\/redefinir-senha\?token_hash=\{\{ \.TokenHash \}\}&amp;type=recovery&amp;contexto=\{\{ \.RedirectTo \| urlquery \}\}\{\{ if \.Data.candidate_portal_slug \}\}&amp;empresa=\{\{ \.Data.candidate_portal_slug \}\}\{\{ end \}\}"/);
});

test("email template previews show inert button controls without navigating", () => {
  for (const template of emailTemplates) {
    const html = renderEmailHtml(template.id, "light", true);
    assert.match(html, /<button type="button" style="[^"]*">/);
    assert.doesNotMatch(html, /<a\b|href="https:\/\//);
    assert.doesNotMatch(html, /\{\{ \.TokenHash \}\}/);
  }
});

test("recovery email export keeps its working Supabase link", () => {
  const html = renderEmailHtml("password-recovery", "light", false);

  assert.match(html, /<a href="\{\{ \.SiteURL \}\}\/redefinir-senha\?token_hash=\{\{ \.TokenHash \}\}&amp;type=recovery&amp;contexto=\{\{ \.RedirectTo \| urlquery \}\}\{\{ if \.Data.candidate_portal_slug \}\}&amp;empresa=\{\{ \.Data.candidate_portal_slug \}\}\{\{ end \}\}"/);
});

test("confirmation and invitation use explicit, complete Test landing links", () => {
  const confirmation = renderEmailHtml("auth-confirmation", "light");
  const invitation = renderEmailHtml("account-invitation", "light");
  assert.match(confirmation, /confirmar-email\?token_hash=\{\{ \.TokenHash \}\}&amp;type=signup/);
  assert.match(invitation, /redefinir-senha\?token_hash=\{\{ \.TokenHash \}\}&amp;type=invite/);
  assert.doesNotMatch(confirmation, /\.ConfirmationURL/);
  assert.doesNotMatch(confirmation, /Olá, \{\{ \.Email \}\}/);
  assert.match(confirmation, /https:\/\/test\.jobforged\.com\/brand\/jobforged-logo\.png/);
});

test("Test and Live Auth point recovery emails to the approved Design System template", async () => {
  const [composeOverride, liveComposeOverride, smtpRootHelper] = await Promise.all([
    readFile(new URL("../deploy/supabase/docker-compose.override.yml", import.meta.url), "utf8"),
    readFile(new URL("../deploy/supabase/docker-compose.live.override.yml", import.meta.url), "utf8"),
    readFile(new URL("../scripts/jbfd-supabase-smtp-test-root.sh", import.meta.url), "utf8"),
  ]);

  for (const source of [composeOverride, smtpRootHelper]) {
    assert.match(source, /GOTRUE_MAILER_TEMPLATES_RECOVERY:\s*https:\/\/test\.jobforged\.com\/api\/auth\/email-templates\/password-recovery/);
    assert.match(source, /GOTRUE_MAILER_SUBJECTS_RECOVERY:\s*Redefina sua senha na JobForged/);
    assert.match(source, /GOTRUE_MAILER_TEMPLATES_INVITE:\s*https:\/\/test\.jobforged\.com\/api\/auth\/email-templates\/account-invitation/);
  }

  assert.match(liveComposeOverride, /GOTRUE_MAILER_TEMPLATES_RECOVERY:\s*https:\/\/jobforged\.com\/api\/auth\/email-templates\/password-recovery/);
  assert.match(liveComposeOverride, /GOTRUE_MAILER_SUBJECTS_RECOVERY:\s*Redefina sua senha na JobForged/);
});


test("all shared email footers identify Test without labeling Live", () => {
  const previous=process.env.APP_ENV;
  try {
    for (const environment of ["test","live"]) {
      process.env.APP_ENV=environment;
      for (const template of emailTemplates) {
        const html=renderEmailHtml(template.id,"light");
        assert.match(html,/Enviado por/);
        assert.equal(html.includes("[TESTE]"),environment==="test");
      }
    }
  } finally { if(previous===undefined) delete process.env.APP_ENV; else process.env.APP_ENV=previous; }
});

test("all email categories share the signup layout and test footer in both themes", () => {
  const previous=process.env.APP_ENV;
  try {
    process.env.APP_ENV="test";
    for(const template of emailTemplates) for(const theme of ["light","dark"]) {
      const html=renderEmailHtml(template.id,theme);
      assert.match(html,/jobforged-logo\.png/);
      assert.match(html,/max-width:600px/);
      assert.match(html,/\[TESTE\]/);
      assert.match(html,/Esta é uma mensagem transacional da JobForged/);
    }
    const html=renderEmailHtml("email-change","light");
    assert.match(html,/type=email_change/);
    assert.match(html,/\{\{ \.TokenHash \}\}/);
  } finally {if(previous===undefined)delete process.env.APP_ENV;else process.env.APP_ENV=previous;}
});

test("administrator invitation keeps the exact intended recipient and uses approved layout", async () => {
  const {sendCompanyInvitationEmail}=await import('../app/lib/brevo-email.ts');
  const original=globalThis.fetch,previous=process.env.APP_ENV,key=process.env.BREVO_API_KEY;
  try {
    process.env.APP_ENV='test';process.env.BREVO_API_KEY='fixture-not-a-secret';
    let payload;
    globalThis.fetch=async(_url,init)=>{payload=JSON.parse(init.body);return Response.json({messageId:'fixture'});};
    assert.equal(await sendCompanyInvitationEmail('invited@example.invalid','A & B <RH>','fixture-token'),'sent');
    assert.deepEqual(payload.to,[{email:'invited@example.invalid'}]);
    assert.equal(payload.cc,undefined);assert.equal(payload.bcc,undefined);
    assert.equal(payload.sender.email,'suporte@jobforged.com');
    assert.match(payload.htmlContent,/A &amp; B &lt;RH&gt;/);
    assert.match(payload.htmlContent,/max-width:600px/);
    assert.match(payload.htmlContent,/\[TESTE\]/);
    assert.match(payload.htmlContent,/convite\?token=fixture-token/);
  } finally {globalThis.fetch=original;if(previous===undefined)delete process.env.APP_ENV;else process.env.APP_ENV=previous;if(key===undefined)delete process.env.BREVO_API_KEY;else process.env.BREVO_API_KEY=key;}
});
