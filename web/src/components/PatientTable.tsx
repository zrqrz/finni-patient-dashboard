import type { Patient } from '@finni/shared';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { age, fullName, streetAddress } from '@/lib/format';

const COLUMN_COUNT = 5;
const SKELETON_ROWS = 5;

export function PatientTable({
  patients,
  isLoading,
  isError,
  onRetry,
  emptyMessage,
  emptyAction,
  onEdit,
}: {
  patients: Patient[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  emptyMessage: string;
  emptyAction?: { label: string; onClick: () => void };
  onEdit: (patient: Patient) => void;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Date of birth (age)</TableHead>
          <TableHead className="hidden md:table-cell">Address</TableHead>
          <TableHead>
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {isLoading &&
          Array.from({ length: SKELETON_ROWS }, (_, i) => (
            <TableRow key={i}>
              {Array.from({ length: COLUMN_COUNT }, (_, j) => (
                <TableCell key={j} className={j === 3 ? 'hidden md:table-cell' : undefined}>
                  <Skeleton className="h-4 w-24" />
                </TableCell>
              ))}
            </TableRow>
          ))}

        {isError && (
          <TableRow>
            <TableCell colSpan={COLUMN_COUNT}>
              <div className="flex items-center gap-3 py-2">
                <p className="text-sm text-destructive">Couldn’t load patients.</p>
                <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                  Retry
                </Button>
              </div>
            </TableCell>
          </TableRow>
        )}

        {!isLoading && !isError && patients?.length === 0 && (
          <TableRow>
            <TableCell colSpan={COLUMN_COUNT} className="py-8 text-center text-muted-foreground">
              <div className="flex flex-col items-center gap-3">
                <p>{emptyMessage}</p>
                {emptyAction && (
                  <Button type="button" variant="outline" size="sm" onClick={emptyAction.onClick}>
                    {emptyAction.label}
                  </Button>
                )}
              </div>
            </TableCell>
          </TableRow>
        )}

        {!isLoading &&
          !isError &&
          patients?.map((p) => (
            <TableRow key={p.id}>
              <TableCell className="font-medium">{fullName(p)}</TableCell>
              <TableCell>
                <StatusBadge status={p.status} />
              </TableCell>
              <TableCell>
                {p.dateOfBirth} ({age(p.dateOfBirth)})
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <div>{streetAddress(p)}</div>
                <div className="text-sm text-muted-foreground">
                  {p.city}, {p.state} {p.postalCode}
                </div>
              </TableCell>
              <TableCell className="text-right">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Edit ${fullName(p)}`}
                  onClick={() => onEdit(p)}
                >
                  Edit
                </Button>
              </TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}
