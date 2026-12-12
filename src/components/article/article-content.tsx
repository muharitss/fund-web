export interface ArticleContentProps {
  html: string;
}

export function ArticleContent({ html }: ArticleContentProps) {
  return (
    <div
      className="article-prose max-w-full overflow-x-hidden"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
