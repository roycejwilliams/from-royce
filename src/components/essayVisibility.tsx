import { useOwnerPosts, useSetPostPrivate } from "../hooks/admin";

// Owner-only list on the write screen: every essay with a public/private switch.
// Private essays stay here and in the database but leave the public Ethos page
// and their own links (which then answer "not found").
function EssayVisibility() {
  const { data, isPending, isError } = useOwnerPosts();
  const { mutate, isPending: saving, variables, isError: saveFailed } = useSetPostPrivate();

  return (
    <section aria-labelledby="essays-heading" className="flex flex-col gap-4 pt-10 border-t border-black/10">
      <div className="flex items-center justify-between">
        <h2
          id="essays-heading"
          className="font-anonymous uppercase text-[8px] tracking-[0.35em] text-black/30"
        >
          Essays
        </h2>
        {data && (
          <span className="font-anonymous uppercase text-[8px] tracking-[0.25em] text-black/30 tabular-nums">
            {data.filter((p) => !p.is_private).length} public / {data.length}
          </span>
        )}
      </div>

      {isPending && (
        <p className="font-anonymous uppercase text-[8px] tracking-[0.25em] text-black/30 animate-pulse">
          Loading...
        </p>
      )}
      {isError && (
        <p role="alert" className="font-anonymous text-xs text-red-700">
          Could not load essays.
        </p>
      )}
      {saveFailed && (
        <p role="alert" className="font-anonymous text-xs text-red-700">
          That change was not saved. Try again.
        </p>
      )}

      <ul className="flex flex-col">
        {data?.map((post) => {
          const busy = saving && variables?.id === post.post_id;
          const isPrivate = Boolean(post.is_private);
          return (
            <li
              key={post.post_id}
              className="flex items-center justify-between gap-4 py-3 border-b border-black/8"
            >
              <div className="min-w-0 flex flex-col gap-1">
                <span
                  className={`font-anonymous text-xs tracking-[0.06em] truncate ${
                    isPrivate ? "text-black/35" : "text-black/75"
                  }`}
                >
                  {post.post_title}
                </span>
                <span className="font-anonymous uppercase text-[7px] tracking-[0.25em] text-black/25">
                  {post.formatted_date}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={!isPrivate}
                aria-label={`${post.post_title}: public`}
                disabled={busy}
                onClick={() => mutate({ id: post.post_id, isPrivate: !isPrivate })}
                className={`flex-shrink-0 font-anonymous uppercase text-[8px] tracking-[0.25em] px-3 py-1.5 rounded-full border transition-colors duration-200 cursor-pointer disabled:opacity-40 ${
                  isPrivate
                    ? "border-black/10 text-black/35 hover:text-black/60"
                    : "border-black/30 text-black/75 hover:border-black/50"
                }`}
              >
                {busy ? "Saving" : isPrivate ? "Private" : "Public"}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default EssayVisibility;
