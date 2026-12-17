"use client";

// Searchable table with Add / Edit dialogs and Delete-with-confirm. Each admin screen configures it.

import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ActionResult } from "@/lib/admin/mutate";
import { EntityForm } from "./entity-form";
import type { FieldDef, Values } from "./form-field";

export type Column<R> = { header: string; cell: (row: R) => ReactNode; className?: string };

type Props<R extends { id: string }> = {
  /** Singular, lower case: "employee", "coverage rule". */
  noun: string;
  rows: R[];
  columns: Column<R>[];
  searchText: (row: R) => string;
  searchPlaceholder?: string;
  /** Extra toolbar controls (e.g. filters) and the predicate they drive. */
  toolbar?: ReactNode;
  filter?: (row: R) => boolean;
  /** Fields for the Add (row undefined) or Edit dialog. */
  fields: (row?: R) => FieldDef[];
  schema: z.ZodType;
  emptyValues: Values;
  toValues: (row: R) => Values;
  create: (values: Values) => Promise<ActionResult>;
  update: (id: string, values: Values) => Promise<ActionResult>;
  remove: (id: string) => Promise<ActionResult>;
  /** How a row is named in the delete confirmation: "Rohan Mehta". */
  describe: (row: R) => string;
};

export function CrudTable<R extends { id: string }>(props: Props<R>) {
  const { noun, rows, columns, searchText, filter } = props;
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<{ row?: R } | null>(null);
  const [deleting, setDeleting] = useState<R | null>(null);

  const q = query.trim().toLowerCase();
  const shown = rows.filter((r) => (!filter || filter(r)) && (!q || searchText(r).toLowerCase().includes(q)));

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={props.searchPlaceholder ?? "Search…"}
            className="pl-8"
            aria-label={`Search ${noun}s`}
          />
        </div>
        {props.toolbar}
        <span className="text-sm text-muted-foreground">
          {shown.length === rows.length ? `${rows.length}` : `${shown.length} of ${rows.length}`}
        </span>
        <Button className="min-h-10 w-full sm:ml-auto sm:w-auto" onClick={() => setEditing({})}>
          <Plus /> Add {noun}
        </Button>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((c) => (
                <TableHead key={c.header} className={c.className}>
                  {c.header}
                </TableHead>
              ))}
              <TableHead className="w-24 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length + 1} className="py-8 text-center text-muted-foreground">
                  {rows.length === 0 ? `No ${noun}s yet. Click "Add ${noun}" to create one.` : "Nothing matches your search."}
                </TableCell>
              </TableRow>
            ) : (
              shown.map((row) => (
                <TableRow key={row.id}>
                  {columns.map((c) => (
                    <TableCell key={c.header} className={c.className}>
                      {c.cell(row)}
                    </TableCell>
                  ))}
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon-sm" className="min-h-10 min-w-10" aria-label={`Edit ${props.describe(row)}`} onClick={() => setEditing({ row })}>
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon-sm" className="min-h-10 min-w-10" aria-label={`Delete ${props.describe(row)}`} onClick={() => setDeleting(row)}>
                      <Trash2 className="text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing?.row ? `Edit ${noun}` : `Add ${noun}`}</DialogTitle>
            {editing?.row && <DialogDescription>{props.describe(editing.row)}</DialogDescription>}
          </DialogHeader>
          {editing && (
            <EntityForm
              key={editing.row?.id ?? "new"}
              fields={props.fields(editing.row)}
              schema={props.schema}
              initialValues={editing.row ? props.toValues(editing.row) : props.emptyValues}
              submitLabel={editing.row ? "Save changes" : `Add ${noun}`}
              onSubmit={(values) => (editing.row ? props.update(editing.row.id, values) : props.create(values))}
              onSuccess={() => setEditing(null)}
              onCancel={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDelete
        noun={noun}
        label={deleting ? props.describe(deleting) : ""}
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => props.remove(deleting!.id)}
      />
    </div>
  );
}

type ConfirmProps = { noun: string; label: string; open: boolean; onClose: () => void; onConfirm: () => Promise<ActionResult> };

function ConfirmDelete({ noun, label, open, onClose, onConfirm }: ConfirmProps) {
  const [pending, startTransition] = useTransition();

  function confirm() {
    startTransition(async () => {
      const result = await onConfirm();
      if (result.ok) toast.success(result.message);
      else toast.error(result.message, { duration: 12_000 });
      onClose();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Delete this {noun}?</DialogTitle>
          <DialogDescription>
            <span className="font-medium text-foreground">{label}</span> will be permanently deleted. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={confirm} disabled={pending}>
            {pending ? "Deleting…" : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
