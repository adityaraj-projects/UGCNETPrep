import { Archive, CheckCircle2, Clock3, Info, SearchCheck } from 'lucide-react';
import type { VerificationStatus } from '../../types/domain';
import { Badge } from '../ui/badge';

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  if (status === 'verified_official') {
    return (
      <Badge variant="emerald">
        <CheckCircle2 className="h-3 w-3" />
        Verified Official
      </Badge>
    );
  }
  if (status === 'pending_official_2027_bulletin' || status === 'pending_official_notification') {
    return (
      <Badge variant="amber">
        <Clock3 className="h-3 w-3" />
        Pending Official Notification
      </Badge>
    );
  }
  if (status === 'under_review') {
    return (
      <Badge variant="indigo">
        <SearchCheck className="h-3 w-3" />
        Under Review
      </Badge>
    );
  }
  if (status === 'archived') {
    return (
      <Badge variant="neutral">
        <Archive className="h-3 w-3" />
        Archived
      </Badge>
    );
  }
  return (
    <Badge variant="blue">
      <Info className="h-3 w-3" />
      Educational Guidance
    </Badge>
  );
}
