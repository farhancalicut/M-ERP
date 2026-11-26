import { Notice } from "@/types/schema";
import { format } from "date-fns";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Pin, Calendar, User } from "lucide-react";

export function NoticeCard({ notice }: { notice: Notice }) {
  return (
    <Card className="rounded-2xl border-border bg-card shadow-xs relative overflow-hidden hover:border-[#ABC270]/60 transition-all">
      {notice.pinned && (
        <div className="absolute top-0 right-0 bg-[#FEC868] text-[#473C33] px-2.5 py-1 rounded-bl-xl font-bold flex items-center gap-1 shadow-xs">
          <Pin className="h-3.5 w-3.5 fill-current" />
          <span className="text-[10px] uppercase tracking-wider">Pinned</span>
        </div>
      )}
      <CardHeader className="p-5 pb-3">
        <div className="flex justify-between items-start pr-16">
          <div>
            <CardTitle className="text-base font-bold text-foreground leading-snug">{notice.title}</CardTitle>
            <CardDescription className="flex items-center space-x-2 mt-1 text-xs text-muted-foreground font-medium">
              <Calendar className="h-3.5 w-3.5 text-[#ABC270]" />
              <span>{notice.publishedAt ? format(notice.publishedAt.toDate(), "MMM dd, yyyy") : "Not published"}</span>
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-5 pt-0">
        <p className="text-sm text-foreground/85 whitespace-pre-wrap line-clamp-3 leading-relaxed font-normal">{notice.description}</p>
        
        {notice.attachments && notice.attachments.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-2 pt-3 border-t border-border/60">
            {notice.attachments.map((file, i) => (
              <a 
                key={i} 
                href={file.fileUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-xs bg-muted/60 hover:bg-[#ABC270]/15 text-foreground px-3 py-1.5 rounded-xl border border-border hover:border-[#ABC270]/60 truncate max-w-[220px] transition-all font-medium flex items-center gap-1.5"
              >
                <span>📎</span>
                <span className="truncate">{file.fileName}</span>
              </a>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
