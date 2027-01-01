import { friendlyApiMessage } from "../../../shared/api/api-error";
import { portalInitials } from "../model/portal-format";
import { useOnline } from "../../../shared/ui/offline-screen";
import { useRef, useState } from "react";
import { Camera, LoaderCircle, Trash2, Upload } from "lucide-react";
import { setMyPortalProfilePhoto } from "../api/portal-profile.api";
import { usePortalContext } from "../model/use-portal-context";
import { getWorkspaceImage, forgetWorkspaceImage } from "../../session/model/workspace-cache";
import { deleteFile, uploadFile } from "../../storage/api/files.api";
import {
  publishMemberProfilePhoto,
  useMemberProfilePhoto,
} from "../../session/model/use-member-profile-photo";
import { Button } from "../../../shared/ui/button";
import { ImageEditorDialog } from "../../../shared/ui/image-editor-dialog";
import { useUnsavedChanges } from "../../../shared/navigation/unsaved-changes";
import { cn } from "../../../shared/ui/utils";

const profileImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maximumProfilePhotoBytes = 5 * 1024 * 1024;

export function PortalProfilePhoto({
  displayName,
  dark = false,
}: {
  displayName: string;
  dark?: boolean;
}) {
  const online = useOnline();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadController = useRef<AbortController | null>(null);
  const { profilePhotoFileId, setProfilePhotoFileId } = usePortalContext();
  const photoUrl = useMemberProfilePhoto(profilePhotoFileId ?? undefined);
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState<{ error: boolean; text: string }>();

  useUnsavedChanges("portal-profile-photo", selectedPhoto !== null || saving);

  function selectPhoto(file?: File) {
    if (!file) return;
    setMessage(undefined);
    if (!profileImageTypes.has(file.type)) {
      setMessage({ error: true, text: "Choose a JPG, PNG or WEBP image." });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (file.size <= 0 || file.size > maximumProfilePhotoBytes) {
      setMessage({ error: true, text: "Choose an image smaller than 5 MB." });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setSelectedPhoto(file);
  }

  async function savePhoto(file: File) {
    if (!online || !navigator.onLine) return;
    const previousFileId = profilePhotoFileId ?? undefined;
    const controller = new AbortController();
    uploadController.current = controller;
    setSelectedPhoto(null);
    setMessage(undefined);
    setProgress(0);
    setSaving(true);
    let uploadedFileId: string | undefined;
    let linked = false;

    try {
      const stored = await uploadFile({
        file,
        scopeType: "TENANT",
        metadata: { category: "portal_profile" },
        signal: controller.signal,
        onProgress: setProgress,
      });
      uploadedFileId = stored.id;
      controller.signal.throwIfAborted();

      const savedFileId = await setMyPortalProfilePhoto(stored.id);
      if (savedFileId !== stored.id)
        throw new Error("The profile photo could not be linked to this account.");
      linked = true;
      setProfilePhotoFileId(stored.id);

      if (previousFileId && previousFileId !== stored.id) {
        await deleteFile(previousFileId).catch(() => undefined);
      }
      try {
        const url = await getWorkspaceImage("photo", stored.id);
        publishMemberProfilePhoto(url, stored.id);
      } catch {
        // The profile file ID is saved; the shared avatar hook will retry loading its URL.
      }
      setMessage({ error: false, text: "Profile photo updated." });
    } catch (error) {
      if (uploadedFileId && !linked) await deleteFile(uploadedFileId).catch(() => undefined);
      setMessage({
        error: true,
        text: controller.signal.aborted
          ? "Upload cancelled. Your previous photo is unchanged."
          : error instanceof Error
            ? error.message
            : "Profile photo could not be updated.",
      });
    } finally {
      setSaving(false);
      uploadController.current = null;
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function removePhoto() {
    if (!profilePhotoFileId || saving || !online) return;
    setSaving(true);
    setMessage(undefined);
    try {
      const removed = await setMyPortalProfilePhoto(null);
      if (removed !== null) throw new Error("The profile photo could not be removed.");
      setProfilePhotoFileId(null);
      void forgetWorkspaceImage("photo");
      await deleteFile(profilePhotoFileId).catch(() => undefined);
      setMessage({ error: false, text: "Profile photo removed." });
    } catch (error) {
      setMessage({
        error: true,
        text: error instanceof Error ? error.message : "Profile photo could not be removed.",
      });
    } finally {
      setSaving(false);
    }
  }

  const initials = portalInitials(displayName);

  return (
    <div className="flex min-w-0 items-center gap-3">
      <div
        className={cn(
          "relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full text-lg font-bold",
          dark ? "bg-white/15 text-white" : "bg-emerald-50 text-emerald-800",
        )}
      >
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={`${displayName} profile photo`}
            className="h-full w-full object-cover"
          />
        ) : (
          initials || <Camera size={24} aria-hidden="true" />
        )}
        {saving ? (
          <span className="absolute inset-0 grid place-items-center bg-slate-950/50 text-white">
            <LoaderCircle size={22} className="animate-spin" aria-label="Saving profile photo" />
          </span>
        ) : null}
      </div>
      <div className="min-w-0 space-y-2">
        <p className={cn("text-xs", dark ? "text-slate-300" : "text-slate-500")}>
          JPG, PNG or WebP · Up to 5&nbsp;MB
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Choose profile photo"
          className="sr-only"
          disabled={saving || !online}
          onChange={(event) => selectPhoto(event.target.files?.[0])}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            className="min-h-11 text-emerald-800"
            variant={dark ? "secondary" : "outline"}
            disabled={saving || !online}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} /> {profilePhotoFileId ? "Change photo" : "Upload photo"}
          </Button>
          {profilePhotoFileId ? (
            <Button
              size="sm"
              className="min-h-11"
              variant="ghost"
              disabled={saving || !online}
              onClick={() => void removePhoto()}
            >
              <Trash2 size={15} /> Remove
            </Button>
          ) : null}
        </div>
        {saving ? (
          <div className="flex flex-wrap items-center gap-2">
            <progress
              aria-label="Profile photo upload progress"
              value={progress}
              max={100}
              className="h-1.5 w-28 accent-emerald-600"
            />
            <span className={cn("text-xs", dark ? "text-slate-300" : "text-slate-500")}>
              {progress}%
            </span>
            {uploadController.current ? (
              <button
                type="button"
                className={cn(
                  "text-xs font-semibold underline",
                  dark ? "text-white" : "text-slate-700",
                )}
                onClick={() => uploadController.current?.abort()}
              >
                Cancel
              </button>
            ) : null}
          </div>
        ) : null}
        {message ? (
          <p
            role={message.error ? "alert" : "status"}
            className={cn(
              "text-xs",
              message.error ? "text-rose-600" : dark ? "text-emerald-200" : "text-emerald-700",
            )}
          >
            {message.error ? friendlyApiMessage(message.text) : message.text}
          </p>
        ) : null}
      </div>
      <ImageEditorDialog
        file={selectedPhoto}
        title="Adjust profile photo"
        {...(!online && { confirmationBlocked: "Reconnect to upload. Your crop will stay here." })}
        onCancel={() => {
          setSelectedPhoto(null);
          if (fileInputRef.current) fileInputRef.current.value = "";
        }}
        onConfirm={(file) => void savePhoto(file)}
      />
    </div>
  );
}
