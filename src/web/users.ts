import { api, explain, session, type Privilege, type User } from "./api";
import { openDialog, toast } from "./dialog";
import { t } from "./i18n";
import { $, el } from "./types";

const PRIVILEGES: Privilege[] = ["can_read", "can_write", "can_update", "can_delete", "is_admin"];

function tick(p: Privilege, on: boolean, locked = false) {
  const box = el("input"); box.type = "checkbox"; box.name = p; box.checked = on; box.disabled = locked;
  return box;
}
/** An administrator has every privilege, and the others need Read: the boxes show it at once. */
function link(boxes: HTMLInputElement[]) {
  const [read, write, update, remove, admin] = boxes as [HTMLInputElement, HTMLInputElement, HTMLInputElement, HTMLInputElement, HTMLInputElement];
  if (admin.checked) for (const b of [read, write, update, remove]) b.checked = true;
  for (const b of [write, update, remove]) b.disabled = admin.checked;
  if (write.checked || update.checked || remove.checked) read.checked = true;
  read.disabled = admin.checked || write.checked || update.checked || remove.checked;
}
const values = (boxes: HTMLInputElement[]) => Object.fromEntries(boxes.map((b) => [b.name, b.checked]));

export function drawUserForm() {
  const form = $<HTMLFormElement>("#newUser"), kept = new FormData(form);
  const field = (name: string, text: string, type: string, attrs: Record<string, string>) => {
    const i = el("input"); i.name = name; i.type = type; i.required = true; i.value = String(kept.get(name) ?? "");
    for (const [k, v] of Object.entries(attrs)) i.setAttribute(k, v);
    return el("label", text, i);
  };
  const boxes = PRIVILEGES.map((p) => tick(p, p === "can_read"));
  link(boxes); boxes.forEach((b) => { b.onchange = () => link(boxes); });
  const set = el("fieldset", "", el("legend", t("privileges")), ...PRIVILEGES.map((p, i) => {
    const row = el("label", "", boxes[i]!, el("span", t(`p.${p}`)), el("small", t(`p.${p}.help`))); row.className = "privilege"; return row;
  }));
  const error = el("p"); error.className = "error"; error.hidden = true; error.setAttribute("role", "alert");
  const send = el("button", t("user.create")); send.className = "primary";
  form.replaceChildren(field("username", t("login.user"), "text", { autocomplete: "off", minlength: "3", maxlength: "40" }),
    field("password", t("password.new"), "password", { autocomplete: "new-password", minlength: "8" }), set, error, send);
  form.onsubmit = async (e) => {
    e.preventDefault(); error.hidden = true; send.disabled = true;
    const data = new FormData(form), username = String(data.get("username")).trim();
    try {
      await api("/api/users", "POST", { username, password: data.get("password"), ...values(boxes) });
      form.replaceChildren(); drawUserForm(); await drawUsers(); toast(t("user.created", { name: username }));
    } catch (x) { error.textContent = explain(x); error.hidden = false; } finally { send.disabled = false; }
  };
}

export async function drawUsers() {
  const users = await api<User[]>("/api/users");
  const rows = users.map((u) => {
    const me = u.id === session.user?.id, boxes = PRIVILEGES.map((p) => tick(p, u[p]));
    link(boxes); if (me) boxes.forEach((b) => { b.disabled = true; });
    boxes.forEach((b, i) => {
      b.setAttribute("aria-label", `${u.username}: ${t(`p.${PRIVILEGES[i]!}`)}`);
      b.onchange = async () => {
        link(boxes);
        try { await api(`/api/users/${u.id}`, "PUT", values(boxes)); toast(t("user.saved", { name: u.username })); }
        catch (x) { toast(explain(x)); await drawUsers(); }
      };
    });
    const password = el("button", t("user.password")), remove = el("button", t("user.delete"));
    password.onclick = () => openDialog({ title: t("user.password.for", { name: u.username }), button: t("save"),
      fields: [{ name: "password", label: t("password.new"), type: "password", attrs: { autocomplete: "new-password", minlength: "8" } }],
      submit: async (d) => { await api(`/api/users/${u.id}`, "PUT", { password: d.get("password") }); toast(t("password.done")); } });
    remove.className = "danger"; remove.onclick = () => openDialog({ title: t("user.delete"), text: t("user.delete.ask", { name: u.username }), button: t("user.delete"), danger: true,
      submit: async () => { await api(`/api/users/${u.id}`, "DELETE"); await drawUsers(); } });
    const actions = el("td", "", ...(me ? [] : [password, remove])); actions.className = "row-actions";
    return el("tr", "", el("td", me ? t("user.you", { name: u.username }) : u.username), ...boxes.map((b) => el("td", "", b)), el("td", u.created ?? ""), actions);
  });
  const head = [t("login.user"), ...PRIVILEGES.map((p) => t(`p.${p}`)), t("user.since"), t("actions")];
  $("#userList").replaceChildren(el("h2", t("users.list")), el("table", "", el("thead", "", el("tr", "", ...head.map((h, i) => Object.assign(el("th", h), { className: i === head.length - 1 ? "row-actions" : "" })))), el("tbody", "", ...rows)));
}
