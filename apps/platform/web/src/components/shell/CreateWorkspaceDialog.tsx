import { useState, type ReactElement } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { FieldError } from '@/components/ui/field-error';
import { requiredTextError } from '@traks/shared';

export function CreateWorkspaceDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (id: string) => void;
}): ReactElement {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);

  const createWorkspace = useMutation({
    mutationFn: () => api.createWorkspace({ name: name.trim() }),
    onSuccess: (result: any) => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      onCreated(result.data.id);
      onOpenChange(false);
      setName('');
    },
  });

  const wsNameError = requiredTextError(name, 100, 'Workspace name');
  const canCreate = !wsNameError && !createWorkspace.isPending;

  const submit = (): void => {
    setTouched(true);
    if (canCreate) createWorkspace.mutate();
  };

  const handleClose = (): void => {
    onOpenChange(false);
    setTimeout(() => {
      setName('');
      setTouched(false);
      createWorkspace.reset();
    }, 200);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent onClose={handleClose} className="max-w-md">
        <DialogHeader>
          <DialogTitle>New workspace</DialogTitle>
          <DialogDescription>
            Workspaces group your sites. Switch between them from the menu at the top.
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div>
            <label className="mb-2 block text-[14px] font-semibold">Name</label>
            <Input
              placeholder="Client projects"
              value={name}
              maxLength={100}
              aria-invalid={touched && !!wsNameError}
              onChange={e => setName(e.target.value)}
              onBlur={() => setTouched(true)}
              autoFocus
              onKeyDown={e => {
                if (e.key === 'Enter') submit();
              }}
            />
            <FieldError message={touched ? wsNameError : null} />
          </div>
          {createWorkspace.isError && (
            <p className="mt-3 text-[13px] text-dn">{createWorkspace.error.message}</p>
          )}
        </DialogBody>

        <DialogFooter>
          <Button variant="ghost" onClick={handleClose}>
            Cancel
          </Button>
          <Button onClick={submit} isLoading={createWorkspace.isPending}>
            Create workspace
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
