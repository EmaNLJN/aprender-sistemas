# Las primeras órdenes. QEMU busca la marca, la que buscaste en «¿Hay un kernel acá adentro?»,
# carga el kernel en la memoria y salta a arranque, con el procesador en 32 bits.
.section .multiboot, "a"
.align 4
marca:
    .long 0x1BADB002                      # la firma
    .long 0x00010000                      # las opciones: abajo digo dónde va cada cosa
    .long -(0x1BADB002 + 0x00010000)      # con esto, los tres suman 0
    .long marca, inicio, fin, fin, arranque

.section .arranque, "ax"
.code32
.global arranque
arranque:
    cli
    mov esp, offset pila_fin

    # Un mapa de arranque: las páginas 0 y 1 están donde dicen. En la etapa 4 lo reemplaza el tuyo.
    mov eax, offset mapa_3
    or eax, 3
    mov [mapa_4], eax
    mov eax, offset mapa_2
    or eax, 3
    mov [mapa_3], eax
    mov dword ptr [mapa_2], 0x83
    mov dword ptr [mapa_2 + 8], 0x200083
    mov eax, offset mapa_4
    mov cr3, eax

    # Los tres interruptores para pasar a 64 bits: renglones de 8 casas en el mapa, 64 bits y paginación.
    mov eax, cr4
    or eax, 0x20
    mov cr4, eax
    mov ecx, 0xC0000080
    rdmsr
    or eax, 0x100
    wrmsr
    mov eax, cr0
    or eax, 0x80010000
    mov cr0, eax

    lgdt [tabla_de_arranque_dato]
    push 0x08
    mov eax, offset en_64_bits
    push eax
    retf

.code64
en_64_bits:
    mov ax, 0x10
    mov ds, ax
    mov es, ax
    mov ss, ax
    mov rsp, offset pila_fin
    call empezar

.section .data
.align 8
tabla_de_arranque:
    .quad 0, 0x00AF9A000000FFFF, 0x00CF92000000FFFF
tabla_de_arranque_dato:
    .word 23
    .quad tabla_de_arranque

.section .bss
.align 4096
mapa_4: .skip 4096
mapa_3: .skip 4096
mapa_2: .skip 4096
pila:   .skip 65536
pila_fin:
