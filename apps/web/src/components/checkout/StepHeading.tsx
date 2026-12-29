/**
 * What the step asks, as the customer would be asked in the shop. The checkout moves the focus to
 * it when the step opens (hence the `tabIndex`).
 */
export default function StepHeading({
  title,
  hint,
}: {
  title: string;
  hint?: string;
}) {
  return (
    <div>
      <h1
        tabIndex={-1}
        className="font-serif text-3xl leading-tight font-medium text-stone-800 outline-none"
      >
        {title}
      </h1>
      {hint && <p className="mt-1 text-sm text-stone-600">{hint}</p>}
    </div>
  );
}
