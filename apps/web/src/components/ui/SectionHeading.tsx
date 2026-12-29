interface Props {
  title: string;
  subtitle?: string;
  /** The page's own title is its `h1`, a section's an `h2`. */
  as?: "h1" | "h2";
  className?: string;
}

/** The title of a section or a page in the site's serif, with a line under it. */
export default function SectionHeading({
  title,
  subtitle,
  as: Tag = "h2",
  className = "",
}: Props) {
  return (
    <div className={className}>
      <Tag className="font-serif text-4xl leading-none font-medium text-stone-800 md:text-5xl">
        {title}
      </Tag>
      {subtitle && <p className="mt-3 text-base text-stone-600">{subtitle}</p>}
    </div>
  );
}
