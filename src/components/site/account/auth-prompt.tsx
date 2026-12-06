"use client";

import { Anchor } from "@/components/i18n/anchor";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { returnPath } from "./pending";
import { useTexts } from "@/components/i18n/texts";

/**
 * "Sign in to save" (12 §1): opened from a save action; signing in or up brings the guest
 * back here and the save is finished then.
 */
export function AuthPrompt({
  title,
  open,
  onOpenChange,
}: {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { account } = useTexts();
  const next = encodeURIComponent(returnPath());
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{account.save.promptText}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Button asChild size="md">
            <Anchor href={`/sign-in?next=${next}`}>{account.save.signIn}</Anchor>
          </Button>
          <Button asChild variant="outline-site" size="md">
            <Anchor href={`/sign-up?next=${next}`}>{account.save.signUp}</Anchor>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
