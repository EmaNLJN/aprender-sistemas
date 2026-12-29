# Dos programas de verdad. Corren en ring 3, y sólo pueden usar la página 1.
# Para pedir algo dejan el número en rax, los datos en rdi y rsi, y tocan el timbre 128.
.section .programas, "ax"
.code64

.global amable
amable:
    mov rax, 1
    lea rdi, [rip + saludo]
    lea rsi, [rip + saludo_fin]
    sub rsi, rdi
    int 128

    # Ahora pide algo que no es suyo: 8 letras de la memoria del kernel.
    mov rax, 1
    mov rdi, 0x100000
    mov rsi, 8
    int 128
    cmp rax, -1
    jne 1f
    mov rax, 1
    lea rdi, [rip + rechazo]
    lea rsi, [rip + rechazo_fin]
    sub rsi, rdi
    int 128
1:  mov rax, 0
    int 128

.global tramposo
tramposo:
    mov byte ptr [0x100000], 7
    mov rax, 1
    lea rdi, [rip + pude]
    lea rsi, [rip + pude_fin]
    sub rsi, rdi
    int 128
    mov rax, 0
    int 128

saludo: .ascii "Hola, soy un programa. No puedo tocar la pantalla: se lo pedí al kernel.\n"
saludo_fin:
rechazo: .ascii "Le pedí mostrar algo de su memoria, y me dijo que no.\n"
rechazo_fin:
pude: .ascii "¡Escribí en la memoria del kernel!\n"
pude_fin:
