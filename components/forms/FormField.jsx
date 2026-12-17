const inputBase =
  "mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-[#101B35] outline-none transition placeholder:text-slate-400 focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100";

export default function FormField({
  label,
  name,
  type = "text",
  required = false,
  defaultValue = "",
  placeholder,
  min,
  max,
  step,
  rows = 3,
  hint,
  as = "input",
  children,
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-[#101B35]">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </span>

      {as === "textarea" ? (
        <textarea
          name={name}
          rows={rows}
          required={required}
          defaultValue={defaultValue || ""}
          placeholder={placeholder}
          className={inputBase}
        />
      ) : as === "select" ? (
        <select
          name={name}
          required={required}
          defaultValue={defaultValue}
          className={inputBase}
        >
          {children}
        </select>
      ) : (
        <input
          type={type}
          name={name}
          required={required}
          defaultValue={defaultValue || ""}
          placeholder={placeholder}
          min={min}
          max={max}
          step={step}
          className={inputBase}
        />
      )}

      {hint && <span className="mt-2 block text-xs leading-5 text-slate-400">{hint}</span>}
    </label>
  );
}
