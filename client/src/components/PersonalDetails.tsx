import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ApiError, type Address, type ProfileInput, type User } from "@/api";
import { useAuth } from "@/auth";
import { cn } from "@/lib/utils";

const MIN_AGE = 18;

type Field<K extends string> = {
  key: K;
  label: string;
  type?: string;
  autoComplete: string;
  placeholder?: string;
  maxLength?: number;
  required?: boolean;
  half?: boolean;
};

const personalFields: Field<"fullName" | "phone" | "dateOfBirth">[] = [
  { key: "fullName", label: "Full name", autoComplete: "name", maxLength: 100 },
  { key: "phone", label: "Phone number", type: "tel", autoComplete: "tel", placeholder: "+91 98765 43210", maxLength: 24 },
  { key: "dateOfBirth", label: "Date of birth", type: "date", autoComplete: "bday" },
];

const addressFields: Field<keyof Address>[] = [
  { key: "line1", label: "Address line 1", autoComplete: "address-line1", placeholder: "House number and street", maxLength: 100, required: true },
  { key: "line2", label: "Address line 2", autoComplete: "address-line2", placeholder: "Apartment, area, landmark", maxLength: 100 },
  { key: "city", label: "City", autoComplete: "address-level2", maxLength: 60, required: true, half: true },
  { key: "state", label: "State / province", autoComplete: "address-level1", maxLength: 60, half: true },
  { key: "postalCode", label: "Postal code", autoComplete: "postal-code", maxLength: 11, required: true, half: true },
  { key: "country", label: "Country", autoComplete: "country-name", maxLength: 60, required: true, half: true },
];

const emptyAddress: Record<keyof Address, string> = { line1: "", line2: "", city: "", state: "", postalCode: "", country: "" };

const toForm = (user: User): ProfileInput => ({
  fullName: user.fullName ?? "",
  phone: user.phone ?? "",
  dateOfBirth: user.dateOfBirth ?? "",
  address: user.address
    ? { ...user.address, line2: user.address.line2 ?? "", state: user.address.state ?? "" }
    : { ...emptyAddress },
});

/** "1994-03-21" → "21 March 1994" in the reader's locale, without time-zone shifts. */
const formatBirthday = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { dateStyle: "long", timeZone: "UTC" });

/** The latest birth date allowed (today, 18 years ago), for the date picker. */
function latestBirthday() {
  const d = new Date();
  d.setFullYear(d.getFullYear() - MIN_AGE);
  return d.toISOString().slice(0, 10);
}

/** An address as the lines you'd write on an envelope. */
const addressLines = (a: Address) =>
  [a.line1, a.line2, [a.city, a.state].filter(Boolean).join(", ") + ` ${a.postalCode}`, a.country].filter(Boolean);

const notAdded = <span className="font-normal text-mist">Not added</span>;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-b border-line py-3 last:border-b-0 last:pb-0">
      <dt className="text-sm text-mist">{label}</dt>
      <dd className="mt-0.5 font-semibold break-words">{children}</dd>
    </div>
  );
}

const inputClass = "mt-2 block min-h-12 w-full rounded-xl border border-line bg-ink px-4 [color-scheme:dark]";

/** Name, phone, date of birth and address: shown, and editable in place. */
export function PersonalDetails({ className }: { className?: string }) {
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState<ProfileInput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const firstInput = useRef<HTMLInputElement>(null);
  const baseId = useId();

  if (!user) return null;
  const editing = form !== null;

  const startEditing = () => {
    setForm(toForm(user));
    setError(null);
    setNotice(null);
    requestAnimationFrame(() => firstInput.current?.focus());
  };

  const stopEditing = () => {
    setForm(null);
    setError(null);
    requestAnimationFrame(() => editButton.current?.focus());
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setError(null);
    setPending(true);
    try {
      await updateProfile(form);
      setNotice("Your details are saved.");
      stopEditing();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn’t save your details. Try again.");
    } finally {
      setPending(false);
    }
  };

  // Address parts are only needed once any of them is filled in.
  const addressStarted = !!form && Object.values(form.address).some((v) => v.trim());

  return (
    <section aria-labelledby={`${baseId}-title`} className={className}>
      <div className="flex items-center justify-between gap-4">
        <h2 id={`${baseId}-title`} className="text-xl font-bold">Personal details</h2>
        {!editing && (
          <button
            ref={editButton}
            type="button"
            onClick={startEditing}
            className="min-h-11 rounded-lg border border-line px-4 font-semibold hover:bg-line"
          >
            Edit<span className="sr-only"> personal details</span>
          </button>
        )}
      </div>

      {!editing ? (
        <>
          <dl className="mt-3">
            <Row label="Full name">{user.fullName || notAdded}</Row>
            <Row label="Phone number">{user.phone || notAdded}</Row>
            <Row label="Date of birth">{user.dateOfBirth ? formatBirthday(user.dateOfBirth) : notAdded}</Row>
            <Row label="Address">
              {user.address ? (
                <address className="not-italic">
                  {addressLines(user.address).map((line, i) => (
                    <span key={i} className="block">{line}</span>
                  ))}
                </address>
              ) : (
                notAdded
              )}
            </Row>
          </dl>
          {notice && <p role="status" className="mt-4 font-semibold text-gain">{notice}</p>}
        </>
      ) : (
        <form className="mt-4 grid gap-4" onSubmit={submit} noValidate>
          {personalFields.map((f, i) => {
            const id = `${baseId}-${f.key}`;
            return (
              <div key={f.key}>
                <label htmlFor={id} className="font-semibold">
                  {f.label} <span className="font-normal text-mist">(optional)</span>
                </label>
                <input
                  ref={i === 0 ? firstInput : undefined}
                  id={id}
                  type={f.type ?? "text"}
                  autoComplete={f.autoComplete}
                  placeholder={f.placeholder}
                  maxLength={f.maxLength}
                  max={f.type === "date" ? latestBirthday() : undefined}
                  value={form[f.key]}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  className={inputClass}
                />
                {f.key === "dateOfBirth" && <p className="mt-1 text-sm text-mist">You must be at least {MIN_AGE}.</p>}
              </div>
            );
          })}

          <fieldset className="grid grid-cols-2 gap-4 border-t border-line pt-4">
            <legend className="col-span-2 float-left mb-1 w-full font-semibold">
              Address <span className="font-normal text-mist">(optional)</span>
            </legend>
            {addressFields.map((f) => {
              const id = `${baseId}-address-${f.key}`;
              const required = f.required && addressStarted;
              return (
                <div key={f.key} className={f.half ? "col-span-2 sm:col-span-1 lg:col-span-2" : "col-span-2"}>
                  <label htmlFor={id} className="text-[0.9375rem] font-semibold">
                    {f.label}
                    {!f.required && <span className="font-normal text-mist"> (optional)</span>}
                    {required && <span className="sr-only"> (required)</span>}
                  </label>
                  <input
                    id={id}
                    type="text"
                    autoComplete={f.autoComplete}
                    placeholder={f.placeholder}
                    maxLength={f.maxLength}
                    aria-required={required || undefined}
                    value={form.address[f.key]}
                    onChange={(e) => setForm({ ...form, address: { ...form.address, [f.key]: e.target.value } })}
                    className={cn(inputClass, required && !form.address[f.key].trim() && "border-mist")}
                  />
                </div>
              );
            })}
            {addressStarted && (
              <div className="col-span-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-mist">Line 1, city, postal code and country are needed.</p>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, address: { ...emptyAddress } })}
                  className="min-h-11 rounded-lg px-2 text-sm font-semibold text-mist underline underline-offset-2 hover:text-white"
                >
                  Clear address
                </button>
              </div>
            )}
          </fieldset>

          {error && (
            <p role="alert" className="rounded-xl border border-flare/60 bg-flare/10 px-4 py-3 text-flare">
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending}
              className="min-h-12 flex-1 rounded-xl bg-azure px-5 font-bold text-ink transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              onClick={stopEditing}
              disabled={pending}
              className="min-h-12 rounded-xl border border-line px-5 font-semibold hover:bg-line"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
