import { useState, type ReactElement } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, MoreHorizontal, Pencil, Copy, Trash2 } from 'lucide-react';
import type { GoalStat } from '@traks/shared';
import { cn, formatCount } from '@/lib/utils';
import { api } from '@/lib/api';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { GoalDef } from './GoalFormModal';
import { PanelError } from './PanelCard';
import { TypeChip } from './TypeChip';

interface GoalsPanelProps {
  siteId: string;
  goals: GoalStat[] | undefined;
  isLoading: boolean;
  isError?: boolean;
  /** The manage callbacks are absent for view-only members, which hides the
   *  tile menus and the "New goal" tile. */
  onAdd?: () => void;
  onEdit?: (goal: GoalDef) => void;
  onDuplicate?: (goal: GoalDef) => void;
  /** Still showing the last period's rates. */
  isStale?: boolean;
  onRetry?: () => void;
}

/** "signup · plan=pro" or "/docs/*": the rule a goal matches, in one line. */
function ruleLabel(goal: GoalStat): string {
  return goal.propKey && goal.propValue
    ? `${goal.target} · ${goal.propKey}=${goal.propValue}`
    : goal.target;
}

/**
 * Goal scorecards: one tile per goal with its conversion rate up front and a
 * meter filled to that rate. Each tile's menu edits, duplicates, or deletes
 * it in place.
 */
export function GoalsPanel({
  siteId,
  goals,
  isLoading,
  isError,
  onAdd,
  onEdit,
  onDuplicate,
  isStale,
  onRetry,
}: GoalsPanelProps): ReactElement {
  const queryClient = useQueryClient();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState('');

  const deleteGoal = useMutation({
    mutationFn: async (goalId: string) => api.deleteGoal(siteId, goalId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['site-goals', siteId] });
      queryClient.invalidateQueries({ queryKey: ['site-analytics', siteId, 'goals'] });
      // Conversions by source counts against the goal definitions too.
      queryClient.invalidateQueries({ queryKey: ['site-analytics', siteId, 'attribution'] });
      setConfirmId(null);
    },
    onError: (err: Error) => setDeleteError(err.message),
  });

  const canManage = Boolean(onEdit);
  // Every goal gets a tile: view-only members have no drawer to reach a
  // capped-off remainder.
  const sorted = [...(goals ?? [])].sort((a, b) => b.uniques - a.uniques);

  return (
    <div className={cn('transition-opacity duration-200', isStale && 'opacity-50')}>
      {isError && !goals ? (
        <section className="t-card">
          <PanelError onRetry={onRetry} />
        </section>
      ) : isLoading || !goals ? (
        <div className="grid grid-cols-1 gap-[18px] md:grid-cols-2">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="h-[160px] animate-pulse rounded-[18px] bg-muted" />
          ))}
        </div>
      ) : goals.length === 0 ? (
        <section className="t-card py-10 text-center">
          <p className="font-semibold">No goals yet</p>
          <p className="mx-auto mt-0.5 max-w-[46ch] text-soft">
            Mark a page visit or a custom event as a goal to see how many visitors reach it.
          </p>
          {onAdd && (
            <button
              onClick={onAdd}
              className="mt-4 h-[38px] rounded-[11px] bg-pri px-4 font-semibold text-onp"
            >
              Add your first goal
            </button>
          )}
        </section>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-[18px] md:grid-cols-2">
            {sorted.map(goal =>
              confirmId === goal.id ? (
                <div
                  key={goal.id}
                  className="flex min-h-[124px] flex-col justify-between rounded-[18px] bg-dn/10 p-5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-ink">{goal.name}</p>
                    <p className="mt-1 text-[12.5px] leading-snug text-dn">
                      Delete this goal? Past reports keep its history.
                    </p>
                  </div>
                  <div className="flex justify-end gap-1">
                    <button
                      onClick={() => setConfirmId(null)}
                      className="rounded-[10px] px-3 py-1 text-[12.5px] font-semibold text-soft hover:bg-canvas transition-colors cursor-pointer"
                    >
                      Keep
                    </button>
                    <button
                      onClick={() => deleteGoal.mutate(goal.id)}
                      disabled={deleteGoal.isPending}
                      className="rounded-[10px] bg-dn px-3 py-1 text-[12.5px] font-semibold text-canvas hover:bg-dn transition-colors cursor-pointer disabled:opacity-60"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ) : (
                <div key={goal.id} className="t-card min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-[16px]">{goal.name}</h2>
                      <p className="mt-0.5 truncate text-[13px] text-soft" title={ruleLabel(goal)}>
                        {ruleLabel(goal)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <TypeChip type={goal.type} />
                      {canManage && (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            aria-label={`${goal.name} options`}
                            className="-mr-1 flex h-6 w-6 items-center justify-center rounded-lg text-faint transition-colors hover:bg-well2 hover:text-ink cursor-pointer"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent className="w-36 border-0 shadow-float-lg">
                            <DropdownMenuItem
                              onClick={() => onEdit?.(goal)}
                              className="text-[12.5px] text-ink"
                            >
                              <Pencil className="h-3.5 w-3.5 text-soft" />
                              Edit
                            </DropdownMenuItem>
                            {onDuplicate && (
                              <DropdownMenuItem
                                onClick={() => onDuplicate(goal)}
                                className="text-[12.5px] text-ink"
                              >
                                <Copy className="h-3.5 w-3.5 text-soft" />
                                Duplicate
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                              onClick={() => {
                                setDeleteError('');
                                setConfirmId(goal.id);
                              }}
                              className="text-[12.5px] text-dn"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete…
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  </div>
                  {/* Phones: rate beside its bar, so a stack of goals stays short. */}
                  <div className="mt-3 flex items-center gap-3 sm:block">
                    <p className="shrink-0 text-[20px] font-bold leading-none tracking-[-0.02em] tabular-nums text-ink sm:text-[30px]">
                      {goal.conversionRate}%
                    </p>
                    <div className="h-2 flex-1 overflow-hidden rounded-lg bg-well sm:mt-3.5">
                      <div
                        className="h-full rounded-full bg-pri"
                        style={{ width: `${Math.min(goal.conversionRate, 100)}%` }}
                      />
                    </div>
                  </div>
                  <p className="mt-2.5 text-[13px] tabular-nums text-soft">
                    {formatCount(goal.uniques)} {goal.uniques === 1 ? 'person' : 'people'},{' '}
                    {formatCount(goal.events)} in total
                  </p>
                </div>
              )
            )}
            {onAdd && (
              <button
                onClick={onAdd}
                className="hidden min-h-[124px] items-center justify-center gap-1.5 rounded-[18px] border-[1.5px] border-dashed sm:flex border-line text-[12.5px] font-semibold text-faint hover:border-faint hover:text-ink transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                New goal
              </button>
            )}
          </div>
          {deleteError && <p className="pt-3 text-[13px] text-dn">{deleteError}</p>}
        </>
      )}
    </div>
  );
}
