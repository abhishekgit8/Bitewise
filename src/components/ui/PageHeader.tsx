type PageHeaderProps = {
  emoji: string;
  title: string;
  description: string;
};

export function PageHeader({ emoji, title, description }: PageHeaderProps) {
  return (
    <header className="mb-6">
      <p className="text-3xl" aria-hidden="true">
        {emoji}
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900">
        {title}
      </h1>
      <p className="mt-1 text-sm leading-6 text-zinc-600">{description}</p>
    </header>
  );
}
