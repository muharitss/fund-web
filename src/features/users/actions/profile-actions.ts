"use server";

import { AuthError } from "next-auth";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { anonymizeUserAccount } from "@/features/users/services/anonymize-account";
import { changeUserPassword } from "@/features/users/services/change-password";
import {
  updateUserAvatar,
  updateUserProfile,
} from "@/features/users/services/update-profile";
import { signIn, signOut } from "@/lib/auth";
import { requireUser, UnauthorizedError } from "@/lib/auth/guards";
import { AVATAR_MAX_SIZE_BYTES } from "@/lib/cloudinary/upload";
import { extractClientIp } from "@/lib/utils/rate-limit";

export interface ProfileActionState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  imageUrl?: string;
}

export async function updateProfileAction(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  try {
    const user = await requireUser();
    const result = await updateUserProfile(user.id, {
      name: formData.get("name"),
      phone: formData.get("phone"),
      address: formData.get("address"),
      bio: formData.get("bio"),
    });

    if (!result.ok) {
      return {
        status: "error",
        message: result.message,
        fieldErrors: result.fieldErrors,
      };
    }

    revalidatePath("/akun");
    revalidatePath("/akun/profil");
    return {
      status: "success",
      message: "Profil berhasil diperbarui.",
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return {
        status: "error",
        message: "Sesi login Anda telah berakhir. Silakan masuk kembali.",
      };
    }
    console.error("[akun/profil] Gagal memperbarui profil", error);
    return {
      status: "error",
      message: "Terjadi kesalahan saat menyimpan profil.",
    };
  }
}

export async function uploadAvatarAction(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  try {
    const user = await requireUser();
    const entry = formData.get("avatar");

    if (!(entry instanceof File) || entry.size === 0) {
      return {
        status: "error",
        message: "Pilih berkas foto terlebih dahulu.",
      };
    }

    if (entry.size > AVATAR_MAX_SIZE_BYTES) {
      return {
        status: "error",
        message: "Ukuran foto maksimal 2 MB.",
      };
    }

    const bytes = new Uint8Array(await entry.arrayBuffer());
    const result = await updateUserAvatar(user.id, {
      type: entry.type,
      size: entry.size,
      bytes,
    });

    if (!result.ok) {
      return {
        status: "error",
        message: result.message,
      };
    }

    revalidatePath("/akun");
    revalidatePath("/akun/profil");
    return {
      status: "success",
      message: "Foto profil berhasil diperbarui.",
      imageUrl: result.imageUrl,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return {
        status: "error",
        message: "Sesi login Anda telah berakhir. Silakan masuk kembali.",
      };
    }
    console.error("[akun/profil] Gagal mengunggah avatar", error);
    return {
      status: "error",
      message: "Gagal mengunggah foto profil. Silakan coba lagi.",
    };
  }
}

export async function changePasswordAction(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const [user, hdrs] = await Promise.all([requireUser(), headers()]);
  const ip = extractClientIp(hdrs);

  try {
    const result = await changeUserPassword(
      user.id,
      {
        currentPassword: formData.get("currentPassword"),
        newPassword: formData.get("newPassword"),
        confirmNewPassword: formData.get("confirmNewPassword"),
      },
      ip,
    );

    if (!result.ok) {
      return {
        status: "error",
        message: result.message,
        fieldErrors: result.fieldErrors,
      };
    }

    if (user.email) {
      try {
        await signIn("credentials", {
          email: user.email,
          password: String(formData.get("newPassword") ?? ""),
          redirect: false,
        });
        return {
          status: "success",
          message: "Password berhasil diubah dan sesi perangkat lain telah dicabut.",
        };
      } catch (signInError) {
        if (!(signInError instanceof AuthError)) {
          throw signInError;
        }
      }
    }

    return {
      status: "success",
      message: "Password berhasil diubah. Silakan masuk kembali dengan password baru.",
    };
  } catch (error) {
    console.error("[akun/profil] Gagal mengubah password", error);
    return {
      status: "error",
      message: "Terjadi kesalahan saat mengubah password.",
    };
  }
}

export async function anonymizeAccountAction(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const [user, hdrs] = await Promise.all([requireUser(), headers()]);
  const ip = extractClientIp(hdrs);

  try {
    const result = await anonymizeUserAccount(
      user.id,
      {
        currentPassword: formData.get("currentPassword"),
        confirmationText: formData.get("confirmationText"),
      },
      ip,
    );

    if (!result.ok) {
      return {
        status: "error",
        message: result.message,
        fieldErrors: result.fieldErrors,
      };
    }

    await signOut({ redirect: false });
    return {
      status: "success",
      message:
        "Akun Anda telah ditutup dan identitas pribadi Anda telah dianonimkan.",
    };
  } catch (error) {
    console.error("[akun/profil] Gagal menganonimkan akun", error);
    return {
      status: "error",
      message: "Terjadi kesalahan saat menutup dan menganonimkan akun.",
    };
  }
}
