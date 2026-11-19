type VisualizerHeadingProps = {
  title: string;
  description: string;
};

export function VisualizerHeading({ title, description }: VisualizerHeadingProps) {
  return (
    <header className="viz-hero">
      <h2>{title}</h2>
      <p className="viz-description">{description}</p>
    </header>
  );
}
