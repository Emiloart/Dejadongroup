import Link from "next/link";

const destinations: Record<string, string> = {
  "Agriculture FAQ": "/businesses/agriculture#faqs",
  "Agro-Real Estate FAQ": "/businesses/agro-real-estate/faqs#faqs",
  "Flexisave FAQ": "/businesses/flexisave#faqs",
  "Partnership Program FAQ": "/partnership-program#faqs",
  "Contact FAQ": "/contact#faqs"
};

export function HomeFaq({ sections }: { sections: string[] }) {
  return (
    <div>
      {sections.map((section) => (
        <h3 key={section}>
          <Link
            href={destinations[section] ?? "/contact#faqs"}
            className="flex min-h-12 items-center py-3 font-sans text-base font-semibold text-agriculture hover:text-orangeAction hover:underline"
          >
            {section.replace(/ FAQ$/, "")}
            <span className="sr-only"> frequently asked questions</span>
          </Link>
        </h3>
      ))}
    </div>
  );
}
