/* Dónde va cada parte en la memoria. Cada página es de 2 MB:
   en la 0 vive el kernel, desde 1 MB, y en la 1, los programas. */
ENTRY(arranque)

SECTIONS {
    . = 1M;
    inicio = .;
    .arranque : { KEEP(*(.multiboot)) *(.arranque) }
    .text : { *(.text .text.*) }
    .rodata : { *(.rodata .rodata.*) }
    .data : { *(.data .data.*) *(.got .got.*) }
    .bss : { *(.bss .bss.*) *(COMMON) }
    ASSERT(. <= 2M, "El kernel no entra en su página")

    . = 2M;
    .programas : { KEEP(*(.programas)) }
    fin = .;

    /DISCARD/ : { *(.eh_frame*) *(.comment) *(.note*) }
}
