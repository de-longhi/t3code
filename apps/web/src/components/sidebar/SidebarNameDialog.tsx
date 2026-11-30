import { T } from "gt-react";
import { useState } from "react";

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";

export interface SidebarNameDialogRequest {
  readonly title: string;
  readonly label: string;
  readonly initialValue: string;
  /** Multi-line notes instead of a single name; an empty value is allowed. */
  readonly multiline?: boolean;
  readonly description?: string;
  readonly onSubmit: (value: string) => void;
}

/** Asks for one name, for renaming a project folder or a sidebar group. */
export function SidebarNameDialog(props: {
  request: SidebarNameDialogRequest | null;
  onClose: () => void;
}) {
  const { request } = props;
  const [shown, setShown] = useState(request);
  if (request !== null && request !== shown) setShown(request);
  const submit = (value: string) => {
    if (!shown || (!value.trim() && !shown.multiline)) return;
    shown.onSubmit(value.trim());
    props.onClose();
  };
  return (
    <AlertDialog
      open={request !== null}
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <AlertDialogPopup>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const input = event.currentTarget.elements.namedItem("name");
            if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) {
              submit(input.value);
            }
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{shown?.title}</AlertDialogTitle>
            {shown?.description ? (
              <AlertDialogDescription>{shown.description}</AlertDialogDescription>
            ) : null}
            {shown?.multiline ? (
              <Textarea
                key={shown.initialValue}
                name="name"
                autoFocus
                rows={10}
                defaultValue={shown.initialValue}
                aria-label={shown.label}
              />
            ) : (
              <Input
                key={shown?.initialValue}
                name="name"
                autoFocus
                defaultValue={shown?.initialValue}
                aria-label={shown?.label}
                onFocus={(event) => event.currentTarget.select()}
              />
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button type="button" variant="outline" />}>
              <T>Cancel</T>
            </AlertDialogClose>
            <Button type="submit">
              <T>Save</T>
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogPopup>
    </AlertDialog>
  );
}
