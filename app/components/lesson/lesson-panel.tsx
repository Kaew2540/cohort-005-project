import type { ReactNode } from "react";
import { MessageSquare, NotebookPen } from "lucide-react";
import {
  CommentThread,
  type RenderedComment,
} from "~/components/comment-thread";
import { Card, CardContent } from "~/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import {
  countDiscussionQuestions,
  lessonPanelTabs,
  type LessonPanelTab,
  type LessonPanelTabSpec,
} from "~/modules/lesson-viewer/panel";
import { LessonNote } from "./lesson-note";
import type { FullLessonData } from "./types";

const TAB_ICONS: Record<LessonPanelTab, typeof MessageSquare> = {
  questions: MessageSquare,
  notes: NotebookPen,
};

function PanelTabList({ tabs }: { tabs: LessonPanelTabSpec[] }) {
  return (
    <TabsList>
      {tabs.map((tab) => {
        const Icon = TAB_ICONS[tab.value];
        return (
          <TabsTrigger key={tab.value} value={tab.value}>
            <Icon />
            {tab.label}
          </TabsTrigger>
        );
      })}
    </TabsList>
  );
}

/** Stays mounted while hidden, so switching tabs keeps half-written text. */
function KeptTabContent({
  value,
  children,
}: {
  value: LessonPanelTab;
  children: ReactNode;
}) {
  return (
    <TabsContent
      value={value}
      forceMount
      className="data-[state=inactive]:hidden"
    >
      {children}
    </TabsContent>
  );
}

/** Discussion Questions and the Person's own notes, as tabs of one card. */
export function LessonPanel({
  comments,
  currentUserId,
  canModerate,
  instructorName,
  note,
}: {
  comments: RenderedComment[];
  currentUserId: number | null;
  canModerate: boolean;
  instructorName: string;
  note: FullLessonData["note"];
}) {
  const tabs = lessonPanelTabs({
    questionCount: countDiscussionQuestions(comments),
    signedIn: currentUserId !== null,
  });

  const contents: Record<LessonPanelTab, ReactNode> = {
    questions: (
      <CommentThread
        comments={comments}
        currentUserId={currentUserId}
        canModerate={canModerate}
        canPost
        instructorName={instructorName}
      />
    ),
    notes: <LessonNote note={note} />,
  };

  return (
    <Card className="mb-8">
      <CardContent>
        <h2 className="sr-only">Discussion and notes</h2>
        <Tabs defaultValue={tabs[0].value} className="gap-4">
          <PanelTabList tabs={tabs} />
          {tabs.map((tab) => (
            <KeptTabContent key={tab.value} value={tab.value}>
              {contents[tab.value]}
            </KeptTabContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}
