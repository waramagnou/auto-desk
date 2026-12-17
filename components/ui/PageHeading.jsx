export default function PageHeading({
  eyebrow,
  title,
  description,
  action,
  backLink,
}) {
  return (
    <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        {backLink}
        {eyebrow && (
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.15em] text-[#0F766E]">
            {eyebrow}
          </p>
        )}
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#101B35] sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            {description}
          </p>
        )}
      </div>
      {action}
    </section>
  );
}
