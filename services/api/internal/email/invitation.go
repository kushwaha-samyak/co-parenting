package email

import (
	"fmt"
	"html"
	"strings"
)

// InvitationV1 deliberately excludes workspace, child and document details.
func InvitationV1(id, to, from, join string) Message {
	const intro = "You’ve been invited to a shared co-parenting workspace in Common Ground."
	const instructions = "Sign in to the app with the Google account using this email address. In Workspaces, review your invitation and choose whether to accept."
	const expiry = "Invitations are valid for seven days. No access is granted until you accept."
	const preview = "Common Ground is in private preview. Ask your inviter for the iOS or Android build, then sign in to review your invitation."
	const privacy = "Your documents stay private until you share them. Shared documents are view only unless their owner grants additional permissions."
	const ignore = "If you weren’t expecting this invitation, no action is needed."
	text := strings.Join([]string{"Your Common Ground workspace invitation", "Hello,", intro, instructions, "Review invitation: " + join, expiry, "New to Common Ground?", preview, privacy, ignore}, "\n\n")
	body := fmt.Sprintf(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Your Common Ground invitation</title></head>
<body style="margin:0;padding:0;background-color:#f3f5f1;font-family:Arial,Helvetica,sans-serif;color:#253b32;-webkit-text-size-adjust:100%%;">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">An invitation to a shared co-parenting workspace. Review it when you are ready.</div>
<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f3f5f1" style="width:100%%;table-layout:fixed;background-color:#f3f5f1;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" align="center" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%%;max-width:600px;table-layout:fixed;background-color:#ffffff;border:1px solid #dfe6dd;border-radius:16px;border-spacing:0;">
<tr><td bgcolor="#1f4d40" style="padding:24px 32px;background-color:#1f4d40;border-radius:15px 15px 0 0;">
<p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:21px;line-height:28px;font-weight:700;color:#ffffff;">Common Ground</p>
<p style="margin:5px 0 0;font-size:13px;line-height:20px;color:#dfeae1;">WORKSPACE INVITATION</p>
</td></tr>
<tr><td style="padding:32px;font-family:Arial,Helvetica,sans-serif;color:#253b32;">
<h1 style="margin:0 0 24px;font-size:26px;line-height:34px;font-weight:700;color:#1f4d40;">Your workspace invitation</h1>
<p style="margin:0 0 16px;font-size:16px;line-height:25px;">Hello,</p>
<p style="margin:0 0 16px;font-size:16px;line-height:25px;">%s</p>
<p style="margin:0 0 24px;font-size:16px;line-height:25px;">%s</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#1f4d40" style="background-color:#1f4d40;border-radius:8px;">
<a href="%s" style="display:inline-block;padding:14px 24px;border:1px solid #1f4d40;border-radius:8px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:22px;font-weight:700;text-decoration:none;color:#ffffff;">Review invitation</a>
</td></tr></table>
<p style="margin:16px 0 28px;font-size:13px;line-height:20px;color:#627268;">%s</p>
<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="width:100%%;border-top:1px solid #e5eae2;">
<tr><td style="padding-top:24px;">
<h2 style="margin:0 0 8px;font-size:16px;line-height:24px;font-weight:700;color:#1f4d40;">New to Common Ground?</h2>
<p style="margin:0 0 24px;font-size:14px;line-height:22px;color:#52645a;">%s</p>
</td></tr></table>
<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f3f6f0" style="width:100%%;background-color:#f3f6f0;border-radius:8px;">
<tr><td style="padding:16px;">
<p style="margin:0 0 5px;font-size:13px;line-height:20px;font-weight:700;color:#1f4d40;">Your privacy, your choice</p>
<p style="margin:0;font-size:13px;line-height:20px;color:#52645a;">%s</p>
</td></tr></table>
</td></tr></table>
<p style="max-width:560px;margin:20px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:19px;color:#5c6b61;">%s</p>
</td></tr></table>
</body></html>`, html.EscapeString(intro), html.EscapeString(instructions), html.EscapeString(join), html.EscapeString(expiry), html.EscapeString(preview), html.EscapeString(privacy), html.EscapeString(ignore))
	return Message{Key: "invitation/" + id + "/v1", From: from, To: to, Subject: "You’re invited to Common Ground", Text: text, HTML: body}
}
