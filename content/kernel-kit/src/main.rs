// Lo que hace tu kernel, en orden. Las seis funciones que faltan están en tu_kernel.rs.
#![no_std]
#![no_main]

// Mientras falten etapas, hay partes que todavía no se usan.
#[allow(dead_code)]
mod maquina;
#[allow(unused_imports, unused_variables)]
mod tu_kernel;

use maquina::pantalla::{AMARILLO, BLANCO, GRIS, VERDE};
use maquina::{decir, paginas, pantalla, programas, revisar, tabla, teclado, timbres};

// arranque.s deja el procesador en 64 bits, y termina llamando a esta función.
#[unsafe(no_mangle)]
extern "C" fn empezar() -> ! {
    revisar::etapa_1();
    pantalla::borrar();
    decir!(AMARILLO, "TU KERNEL\n\n");
    decir!(VERDE, "1. La pantalla");
    decir!(GRIS, "  Estas letras las pone tu función, de a una.\n");

    revisar::etapa_2();
    tabla::cargar();
    decir!(VERDE, "2. La tabla");
    decir!(
        GRIS,
        "     Cargada. El kernel corre en ring {}.\n",
        tabla::ring()
    );

    revisar::etapa_3();
    timbres::preparar();
    decir!(VERDE, "3. El timbre");
    decir!(GRIS, "    Suena el reloj:");
    for _ in 0..5 {
        timbres::esperar(5);
        decir!(BLANCO, " tic");
    }
    decir!(GRIS, "\n");

    revisar::etapa_4();
    paginas::usar_tu_mapa();
    decir!(VERDE, "4. Las páginas");
    decir!(
        GRIS,
        "  Vale tu mapa: una es del kernel, y otra, de los programas.\n"
    );

    revisar::etapa_5();
    decir!(VERDE, "5. Los pedidos");
    decir!(GRIS, "  Arranca un programa en ring 3.\n");
    programas::correr(programas::amable());

    revisar::etapa_6();
    decir!(VERDE, "6. El tramposo");
    decir!(
        GRIS,
        "  Arranca otro, que quiere escribir en la memoria del kernel.\n"
    );
    programas::correr(programas::tramposo());

    decir!(
        AMARILLO,
        "\nTu kernel sigue andando. Hacé clic en la ventana y escribí algo:\n\n"
    );
    teclado::atender();
}
