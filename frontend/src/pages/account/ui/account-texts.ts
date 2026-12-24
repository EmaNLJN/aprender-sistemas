export const PASSWORD_TITLE = 'Cambiar la contraseña';
export const PASSWORD_CHANGED =
  'Tu contraseña cambió. Cerramos tus otras sesiones; esta sigue abierta.';
export const CURRENT_PASSWORD_WRONG = 'La contraseña actual no es correcta.';
export const DATA_TITLE = 'Descargá los datos de tu cuenta';
export const DATA_DESCRIPTION =
  'Un archivo JSON con tu cuenta, el progreso guardado en el servidor, tus intentos y tus importaciones. No es el mismo archivo que «Exportar mi progreso» y no se importa en Método. Podés descargarlo hasta 3 veces por día.';
export const DELETION_TITLE = 'Borrar tu cuenta';
export const DELETION_WARNING =
  'Se borra tu cuenta con todo lo que guardó en el servidor: el progreso, los intentos, el código y las importaciones. No se puede deshacer. Las copias de seguridad lo conservan un tiempo: el aviso de privacidad dice cuánto.';
export const DELETION_NOT_RESET =
  'No es «Borrar todo» de Método, que borra tu progreso y conserva la cuenta. También se borra lo que tu cuenta guardó en este navegador.';
export const DELETION_STARTED =
  'Se está borrando tu cuenta con todo lo que guardó: el progreso, los intentos, el código y las importaciones. No se puede deshacer.';
export const DELETION_UNKNOWN =
  'No pudimos saber si el taller recibió el pedido: puede que tu cuenta ya se esté borrando. Recargá la página para comprobarlo.';
export const CHANGE_UNKNOWN =
  'Puede que el cambio se haya hecho igual: si tu contraseña actual ya no sirve, probá con la nueva.';
export const SIGNED_IN_AGAIN =
  'Ya volviste a ingresar. Si todavía querés hacerlo, volvé a intentarlo.';
export const UNDERSTOOD_REQUIRED = 'Marcá la casilla para confirmar.';

export function dataSaved(filename: string): string {
  return `Listo: se descargó ${filename}.`;
}
export const SIGN_OUT_QUESTION_TITLE = 'Hay cambios que no llegaron a tu cuenta';
export const KEEP_AND_LEAVE = 'Conservarlos y salir';
export const KEEP_AND_LEAVE_HINT =
  'Quedan en este navegador y se envían la próxima vez que ingreses acá con tu cuenta. Si no volvés, vencen en 30 días.';
export const DISCARD_AND_LEAVE = 'Descartarlos y salir';
export const DISCARD_AND_LEAVE_HINT = 'Se pierden y no se pueden recuperar.';
export const DOWNLOAD_COPY = 'Descargar una copia';
export const DOWNLOAD_COPY_HINT =
  'Es un archivo para guardar aparte: el taller no lo puede volver a importar.';
export const LEAVE_UNSENT = 'Salir sin enviarlos';
export const LEAVE_UNSENT_HINT = 'Se pierden: en este navegador no queda nada guardado.';
export const BACK_TO_WORKSHOP = 'Volver al taller';

const UNSENT_REASONS: Readonly<Record<string, string>> = {
  offline: 'no hay conexión con el taller',
  'signed-out': 'tu sesión venció',
  'account-changed': 'la sesión cambió de cuenta',
  'still-writing': 'seguiste escribiendo mientras salías',
  rejected: 'el taller no los aceptó',
  erased: 'tu progreso se borró desde otra pestaña o dispositivo',
};

export function unsentChanges(count: number, reason: string): string {
  const stayed = count === 1 ? 'cambio no se pudo enviar' : 'cambios no se pudieron enviar';
  const why =
    reason === 'rejected' && count === 1 ? 'el taller no lo aceptó' : UNSENT_REASONS[reason];
  return `${count} ${stayed}: ${why ?? 'el taller no responde'}.`;
}
export const SENDING_CHANGES = 'Enviando tus cambios…';
export const PROGRESS_LABEL = 'Tu progreso';
export const ANOTHER_ACCOUNT_LINE = 'La sesión cambió de cuenta';
