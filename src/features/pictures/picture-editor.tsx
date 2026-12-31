"use client";
import { useEffect, useRef, useState, useTransition, type ChangeEvent } from "react";
import { createPortal } from "react-dom";
import { ClubPicture } from "@/components/activity/club-picture";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { Notice } from "@/components/ui/notice";
import { buttonClass } from "@/components/ui/styles";
import { CONNECTION_ERROR } from "@/lib/activities/errors";
import type { ClubPicture as Picture } from "@/lib/pictures/address";
import { isBigEnough, moveDirection, PICTURE_SIZES } from "@/lib/pictures/crop";
import { removePictureAction, savePictureAction } from "./actions";
import { closePhoto, makePictures, openPhoto, type Photo } from "./prepare";

type Message = { tone: "success" | "warning" | "danger"; text: string };

const NOT_A_PICTURE = "This file can’t be opened here. Choose a JPG or PNG picture.";
const TOO_SMALL = `This picture is too small. Choose one that is at least ${PICTURE_SIZES.small.width} pixels wide.`;
const SAVED: Message = { tone: "success", text: "Your picture is saved." };
const OLD_IS_LEFT: Message = { tone: "warning", text: "Your picture is saved, but the old one couldn’t be deleted. To delete it too, remove the picture and add it again." };
const noConnection = () => ({ ok: false as const, message: CONNECTION_ERROR });

/** The club's one picture: add it, change it, or take it away. */
export function PictureEditor({ schoolSlug, activityId, activityName, picture }: { schoolSlug: string; activityId: string; activityName: string; picture: Picture | null }) {
  const chooser = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  /** The photo that was just chosen. The window is open as long as there is one. */
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [pending, startTransition] = useTransition();
  const [ready, setReady] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- marks the buttons interactive after hydration
  useEffect(() => setReady(true), []);
  useEffect(() => () => void (photo && closePhoto(photo)), [photo]);

  const fail = (text: string) => setMessage({ tone: "danger", text });

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = ""; // so that the same file can be chosen again
    if (!file) return;
    setMessage(null);
    const chosen = await openPhoto(file).catch(() => null);
    if (!chosen) return fail(NOT_A_PICTURE);
    if (isBigEnough(chosen.width, chosen.height)) return setPhoto(chosen);
    closePhoto(chosen);
    fail(TOO_SMALL);
  }

  function save(chosen: Photo, position: number) {
    setMessage(null);
    startTransition(async () => {
      const pictures = await makePictures(chosen, position).catch(() => null);
      if (!pictures) return fail(NOT_A_PICTURE);
      const answers = new FormData();
      answers.set("allowed", "yes");
      answers.set("large", pictures.large);
      answers.set("small", pictures.small);
      const result = await savePictureAction(schoolSlug, activityId, answers).catch(noConnection);
      if (!result.ok) return fail(result.message);
      setMessage(result.oldIsLeft ? OLD_IS_LEFT : SAVED);
      dialog.current?.close();
    });
  }

  function remove() {
    if (!window.confirm(`Remove the picture of ${activityName}?`)) return;
    setMessage(null);
    startTransition(async () => {
      const result = await removePictureAction(schoolSlug, activityId).catch(noConnection);
      setMessage(result.ok ? { tone: "success", text: "The picture is gone." } : { tone: "danger", text: result.message });
    });
  }

  function closed() {
    setPhoto(null);
    // What went wrong with a photo doesn't matter anymore.
    setMessage((m) => (m?.tone === "danger" ? null : m));
  }

  return (
    <section id="picture" aria-labelledby="picture-heading" className="scroll-mt-6 space-y-3">
      <div>
        <h3 id="picture-heading" className="mb-1 font-medium">
          Picture
        </h3>
        <p className="text-sm text-ink-muted">One photo of your team or of what you do. It shows on your page and on your card in Explore.</p>
      </div>
      {picture ? <ClubPicture picture={picture} size="small" alt={`Picture of ${activityName}`} className="max-w-sm rounded-xl border border-line" /> : null}
      <div className="flex flex-wrap gap-2.5">
        <button type="button" onClick={() => chooser.current?.click()} disabled={pending} data-ready={ready ? "true" : undefined} className={buttonClass("secondary")}>
          <Icon name="picture" className="text-brand" />
          {picture ? "Change picture" : "Add a picture"}
        </button>
        {picture ? (
          <button type="button" onClick={remove} disabled={pending} className={buttonClass("danger")}>
            {pending && !photo ? "Removing…" : "Remove picture"}
          </button>
        ) : null}
        <input ref={chooser} type="file" accept="image/jpeg,image/png,image/webp" onChange={choose} hidden data-testid="picture-file" />
      </div>
      {message && !photo ? <Notice tone={message.tone}>{message.text}</Notice> : null}

      {photo
        ? // Outside of the form around it, so that Enter doesn't send that one.
          createPortal(
            <Dialog ref={dialog} labelledBy="picture-dialog-heading" step={photo.src} onClose={closed} className="w-160">
              <PhotoForm
                key={photo.src}
                photo={photo}
                heading={picture ? "Change the picture" : "Add a picture"}
                problem={message?.tone === "danger" ? message.text : null}
                pending={pending}
                onSave={(position) => save(photo, position)}
                onChooseOther={() => chooser.current?.click()}
              />
              <DialogClose dialog={dialog} />
            </Dialog>,
            document.body,
          )
        : null}
    </section>
  );
}

type PhotoFormProps = {
  photo: Photo;
  heading: string;
  problem: string | null;
  pending: boolean;
  /** Position 0 shows the top or left end of the photo, 1 the other one. */
  onSave: (position: number) => void;
  onChooseOther: () => void;
};

/** Which part of the photo shows, and the question that comes before every picture. */
function PhotoForm({ photo, heading, problem, pending, onSave, onChooseOther }: PhotoFormProps) {
  const allowed = useRef<HTMLInputElement>(null);
  const [position, setPosition] = useState(50);
  const [notAllowed, setNotAllowed] = useState(false);
  const direction = moveDirection(photo.width, photo.height);

  function save() {
    if (allowed.current!.checked) return onSave(position / 100);
    setNotAllowed(true);
    allowed.current!.focus();
  }

  return (
    <div className="space-y-5 p-5 sm:p-6.5">
      <h2 id="picture-dialog-heading" className="pr-10 text-[1.4375rem] leading-tight font-bold">
        {heading}
      </h2>
      <div className="space-y-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- a file that is still only on this device */}
        <img
          src={photo.src}
          alt="What will show of your picture"
          className="block aspect-video w-full rounded-xl bg-canvas object-cover"
          style={{ objectPosition: `${position}% ${position}%` }}
        />
        {direction ? (
          <label className="block text-sm font-medium">
            Move the picture {direction}
            <input
              type="range"
              min={0}
              max={100}
              value={position}
              onChange={(e) => setPosition(Number(e.currentTarget.value))}
              className="mt-1 block h-8 w-full accent-[var(--color-brand)]"
            />
          </label>
        ) : null}
      </div>
      <div className="space-y-1.5">
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line px-4 py-3 has-checked:border-brand has-checked:bg-brand-soft">
          <input
            ref={allowed}
            type="checkbox"
            onChange={() => setNotAllowed(false)}
            aria-invalid={notAllowed ? true : undefined}
            aria-describedby={notAllowed ? "picture-allowed-error" : undefined}
            className="mt-1 size-4 shrink-0 accent-[var(--color-brand)]"
          />
          <span className="font-medium">Everyone in this picture is allowed to be shown</span>
        </label>
        {notAllowed ? (
          <p id="picture-allowed-error" className="text-sm font-medium text-danger">
            Tick this first. If you aren’t sure about someone, choose another picture.
          </p>
        ) : null}
      </div>
      <p className="flex gap-2.5 text-[0.9375rem] text-ink-muted">
        <Icon name="lock" className="mt-1" />
        Only people who are signed in at your school can see it.
      </p>
      {problem ? <Notice tone="danger">{problem}</Notice> : null}
      <div className="flex flex-wrap gap-2.5">
        <button type="button" onClick={save} disabled={pending} className={buttonClass("primary")}>
          {pending ? "Saving…" : "Use this picture"}
        </button>
        <button type="button" onClick={onChooseOther} disabled={pending} className={buttonClass("secondary")}>
          Choose another
        </button>
      </div>
    </div>
  );
}
