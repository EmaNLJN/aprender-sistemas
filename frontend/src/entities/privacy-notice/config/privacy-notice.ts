export interface PrivacyNoticeSection {
  readonly heading: string;
  readonly paragraphs: readonly string[];
}

export interface PrivacyNotice {
  readonly version: string;
  readonly title: string;
  readonly sections: readonly PrivacyNoticeSection[];
}

export const PRIVACY_NOTICE: PrivacyNotice = {
  version: '2026-12-dev-2',
  title: 'Aviso de privacidad',
  sections: [
    {
      heading: 'Quién es responsable de tus datos',
      paragraphs: [
        'El taller está en preparación y todavía no está abierto al público. Antes de abrirlo, acá van a figurar el nombre, el domicilio y el email de quien responde por tus datos, y te vamos a pedir que aceptes el aviso de nuevo.',
        'Mientras tanto, para cualquier consulta o pedido, hablá con quien te invitó al taller.',
      ],
    },
    {
      heading: 'Qué guardamos',
      paragraphs: [
        'De tu cuenta: tu nombre, tu email, tu contraseña cifrada de forma que nadie puede leerla, y cuándo aceptaste este aviso. De tus sesiones: la dirección IP, el navegador y la última actividad.',
        'De tu estudio: los ejercicios que hacés, tus intentos y resultados, las pistas que pedís, y lo que escribís, como código, notas y explicaciones. Cada vez que ejecutás un ejercicio, el código que mandaste y su resultado se guardan en el servidor. El resto de tu avance se guarda por ahora sólo en este navegador. Cuando el taller empiece a sincronizarlo, se va a guardar también en el servidor, para que puedas seguir desde otro dispositivo.',
        'Usamos sólo las cookies necesarias para mantener tu sesión y proteger tu ingreso. No hay publicidad ni seguimiento.',
      ],
    },
    {
      heading: 'Para qué los usamos',
      paragraphs: [
        'Para que entres con tu cuenta, guardar tu avance, ejecutar tu código, ayudarte a recuperar el acceso, mejorar los ejercicios y cuidar la seguridad del taller.',
      ],
    },
    {
      heading: 'Qué es obligatorio',
      paragraphs: [
        'Para tener una cuenta necesitamos tu nombre, tu email y una contraseña. Lo demás depende de cómo uses el taller. No escribas datos personales ni contraseñas en tu código o tus notas.',
      ],
    },
    {
      heading: 'Quién puede verlos',
      paragraphs: [
        'Quien administra el taller ve tu nombre, tu email y cómo lo usás: qué resolviste, cuántos intentos hiciste, qué ayuda pediste y cuándo estuviste activo. Sus pantallas no muestran tu código, tus notas ni tus explicaciones. Cada vez que consulta el uso de una cuenta, queda registrado.',
        'Quien mantiene el servidor tiene acceso técnico a la base de datos y a las copias de seguridad. Lo usa sólo para mantener o reparar el taller.',
      ],
    },
    {
      heading: 'Qué se comparte con terceros',
      paragraphs: [
        'Tu código se ejecuta en el servidor del taller, en un entorno aislado. No se lo mandamos a ningún otro servicio.',
        'Si el taller te manda correos, lo hace con Brevo, una empresa europea que recibe tu nombre y tu email para entregarlos. No vendemos tus datos.',
      ],
    },
    {
      heading: 'Cuánto tiempo los guardamos',
      paragraphs: [
        'Tu cuenta y tu avance, mientras tengas la cuenta. El código de cada ejecución guardada en el servidor, 90 días; el que aprobó un ejercicio y el último que probaste quedan mientras tengas la cuenta. Los archivos de avance que importes, 90 días.',
        '«Borrar todo» borra el avance de este navegador, pero no lo que ya guardó el servidor: el código que ejecutaste, sus resultados y qué ejercicios aprobaste. Para eso hay que borrar la cuenta: se borra todo y no se puede deshacer. Las copias de seguridad pueden conservarlo hasta 35 días más.',
      ],
    },
    {
      heading: 'Si compartís la computadora',
      paragraphs: [
        'Usá «Salir» al terminar y no marques «Recordarme». Mientras tu avance se guarde sólo en el navegador, otra persona que use ese mismo navegador puede verlo.',
      ],
    },
    {
      heading: 'Tus derechos',
      paragraphs: [
        'Podés pedir gratis una copia de tus datos, corregirlos o borrarlos: hablá con quien te invitó al taller. Respondemos los pedidos de acceso en 10 días corridos, y los de corrección o borrado en 5 días hábiles (Ley 25.326, artículos 14 y 16).',
        'Si no estás conforme, podés reclamar ante la Agencia de Acceso a la Información Pública, que controla el cumplimiento de esa ley.',
      ],
    },
    {
      heading: 'Menores de edad',
      paragraphs: [
        'El taller es sólo para mayores de 18 años. Si nos enteramos de que una cuenta es de una persona menor, la borramos.',
      ],
    },
    {
      heading: 'Si este aviso cambia',
      paragraphs: ['Te lo mostramos al entrar y te pedimos que lo aceptes de nuevo.'],
    },
  ],
};
