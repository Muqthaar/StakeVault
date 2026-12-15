"use client";

import { ActionStateForm } from "@/components/ui/ActionStateForm";
import { Button } from "@/components/ui/Button";
import { createCommentAction, reportCommentAction } from "@/actions/social";

type DiscussionEntry = {
  id: string;
  body: string;
  isQuestion: boolean;
  createdAt: Date;
  userId: string;
  user: { name: string };
  replies: Array<{
    id: string;
    body: string;
    createdAt: Date;
    userId: string;
    user: { name: string };
  }>;
};

export function ProjectQa({
  projectId,
  comments,
  signedIn,
}: {
  projectId: string;
  comments: DiscussionEntry[];
  signedIn: boolean;
}) {
  return (
    <div className="space-y-4">
      {signedIn ? (
        <ActionStateForm action={createCommentAction} initialState={{}} className="space-y-2">
          <input type="hidden" name="projectId" value={projectId} />
          <input type="hidden" name="parentId" value="" />
          <input type="hidden" name="isQuestion" value="true" />
          <label className="block text-sm font-medium">
            Ask a question
            <textarea name="body" required minLength={3} maxLength={2000} rows={3} className="mt-1 w-full rounded-xl border border-line bg-background p-3 text-foreground" />
          </label>
          <Button type="submit" size="sm">Post question</Button>
        </ActionStateForm>
      ) : <p className="text-sm text-muted">Sign in and verify your email to ask or answer questions.</p>}

      {!comments.length ? <p className="text-sm text-muted">No questions yet. Start the conversation.</p> : null}
      {comments.map((comment) => (
        <article key={comment.id} className="space-y-3 rounded-xl border border-line bg-surface-raised p-4">
          <div>
            <p className="text-xs text-muted">{comment.user.name} · {comment.createdAt.toLocaleDateString("en-IN")}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">{comment.body}</p>
          </div>
          {comment.replies.map((reply) => (
            <div key={reply.id} className="ml-4 border-l-2 border-primary/30 pl-3">
              <p className="text-xs text-muted">{reply.user.name} · {reply.createdAt.toLocaleDateString("en-IN")}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">{reply.body}</p>
            </div>
          ))}
          {signedIn ? (
            <>
              <ActionStateForm action={createCommentAction} initialState={{}} className="space-y-2">
                <input type="hidden" name="projectId" value={projectId} />
                <input type="hidden" name="parentId" value={comment.id} />
                <input type="hidden" name="isQuestion" value="false" />
                <label className="sr-only" htmlFor={`reply-${comment.id}`}>Reply to {comment.user.name}</label>
                <textarea id={`reply-${comment.id}`} name="body" required minLength={3} maxLength={2000} rows={2} placeholder="Write a reply…" className="w-full rounded-xl border border-line bg-background p-3 text-sm text-foreground" />
                <Button type="submit" size="sm" variant="secondary">Reply</Button>
              </ActionStateForm>
              <ActionStateForm action={reportCommentAction} initialState={{}} className="flex items-center gap-2">
                <input type="hidden" name="commentId" value={comment.id} />
                <label className="sr-only" htmlFor={`report-${comment.id}`}>Why are you reporting this question?</label>
                <input id={`report-${comment.id}`} name="reason" required minLength={5} maxLength={500} placeholder="Report reason" className="min-w-0 flex-1 rounded-lg border border-line bg-background px-2 py-1 text-xs" />
                <Button type="submit" variant="ghost" size="sm">Report</Button>
              </ActionStateForm>
            </>
          ) : null}
        </article>
      ))}
    </div>
  );
}
