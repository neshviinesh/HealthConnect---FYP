import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";

export default function ArticleDetails() {
  const { slug } = useParams();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    async function loadArticle() {
      setLoading(true);
      setErrorMsg("");

      const { data, error } = await supabase
        .from("articles")
        .select("*")
        .eq("slug", slug)
        .eq("is_published", true)
        .single();

      if (error || !data) {
        console.error("Load article error:", error?.message);
        setErrorMsg("Article not found.");
        setLoading(false);
        return;
      }

      setArticle(data);
      setLoading(false);
    }

    loadArticle();
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-72px)] bg-gray-50 px-6 py-10">
        <div className="mx-auto max-w-7xl">Loading article...</div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="min-h-[calc(100vh-72px)] bg-gray-50 px-6 py-10">
        <div className="mx-auto max-w-7xl rounded-xl border bg-white p-6 shadow-sm">
          <p className="text-red-600">{errorMsg}</p>
          <Link
            to="/articles"
            className="mt-4 inline-block text-blue-600 hover:underline"
          >
            Back to Articles
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-72px)] bg-gray-50">
      <div className="mx-auto max-w-7xl px-6 py-10">
        <Link
          to="/articles"
          className="text-sm font-semibold text-blue-600 hover:underline"
        >
          ← Back to Articles
        </Link>

        <article className="mt-6 overflow-hidden rounded-2xl border bg-white shadow-sm">
          {article.image_url ? (
            <img
              src={article.image_url}
              alt={article.title}
              className="h-72 w-full object-cover"
            />
          ) : null}

          <div className="p-8">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                {article.category}
              </span>
              <span className="text-sm text-gray-500">
                {new Date(article.created_at).toLocaleDateString()}
              </span>
              <span className="text-sm text-gray-500">
                By {article.author_name}
              </span>
            </div>

            <h1 className="text-3xl font-bold text-gray-900">
              {article.title}
            </h1>

            {article.summary && (
              <p className="mt-4 text-lg leading-8 text-gray-600">
                {article.summary}
              </p>
            )}

            <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900">
              This article is for informational purposes only and does not
              replace professional medical advice.
            </div>

            <div className="prose prose-gray mt-8 max-w-none">
              {article.content.split("\n").map((paragraph, index) => (
                <p key={index} className="mb-4 leading-8 text-gray-700">
                  {paragraph}
                </p>
              ))}
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}