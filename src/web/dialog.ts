import { explain } from "./api";
import { t } from "./i18n";
import { $, el } from "./types";

export interface Field { name: string; label: string; type?: string; value?: string | number; options?: [string, string][]; attrs?: Record<string, string> }
export function input(f: Field): HTMLLabelElement {
  const control = f.options ? el("select") : el("input");
  if (control instanceof HTMLSelectElement) control.append(...f.options!.map(([v, text]) => new Option(text, v)));
  else control.type = f.type ?? "text";
  control.name = f.name; control.required = true;
  if (f.value !== undefined) control.value = String(f.value);
  for (const [k, v] of Object.entries(f.attrs ?? {})) control.setAttribute(k, v);
  return el("label", f.label, control);
}
/** One dialog for every form and confirmation. It stays open, with the reason, when the server refuses. */
export function openDialog(o: { title: string; text?: string; fields?: Field[]; button: string; danger?: boolean; submit: (form: FormData) => Promise<void> }) {
  const box = el("dialog"), form = el("form"), error = el("p"), send = el("button", o.button), cancel = el("button", t("cancel"));
  box.setAttribute("aria-label", o.title);
  error.className = "error"; error.hidden = true; error.setAttribute("role", "alert");
  send.className = o.danger ? "danger" : "primary"; cancel.type = "button"; cancel.onclick = () => box.close();
  const actions = el("div", "", cancel, send); actions.className = "actions";
  form.append(el("h2", o.title), ...(o.text ? [el("p", o.text)] : []), ...(o.fields ?? []).map(input), error, actions);
  form.onsubmit = async (e) => {
    e.preventDefault(); send.disabled = true; error.hidden = true;
    try { await o.submit(new FormData(form)); box.close(); }
    catch (x) { error.textContent = explain(x); error.hidden = false; }
    finally { send.disabled = false; }
  };
  box.append(form); box.onclose = () => box.remove();
  document.body.append(box); box.showModal();
  if (o.danger) cancel.focus();
}
let timer = 0;
export function toast(text: string) {
  $("#toast").textContent = text; $("#toast").hidden = false;
  clearTimeout(timer); timer = window.setTimeout(() => { $("#toast").hidden = true; }, 5000);
}
