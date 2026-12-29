# Las puertas de los timbres. Cada una anota qué número sonó, y todas van a parar a comun,
# que guarda los registros, llama a sono (en timbres.rs) y los vuelve a poner.
.section .text
.code64

.macro puerta numero
puerta_\numero:
    # En estos timbres, el procesador ya dejó un código en la pila. En los demás ponemos un 0.
    .if \numero != 8 && \numero != 10 && \numero != 11 && \numero != 12 && \numero != 13 && \numero != 14 && \numero != 17
    push 0
    .endif
    push \numero
    jmp comun
.endm

.irp numero, 0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,128
puerta \numero
.endr

comun:
    push rax
    push rbx
    push rcx
    push rdx
    push rsi
    push rdi
    push rbp
    push r8
    push r9
    push r10
    push r11
    push r12
    push r13
    push r14
    push r15
    mov rdi, rsp
    cld
    call sono
    pop r15
    pop r14
    pop r13
    pop r12
    pop r11
    pop r10
    pop r9
    pop r8
    pop rbp
    pop rdi
    pop rsi
    pop rdx
    pop rcx
    pop rbx
    pop rax
    add rsp, 16
    iretq

# correr_en_ring_3(desde dónde, con qué pila): baja a ring 3, y no vuelve hasta que alguien
# llame a volver_al_kernel.
.global correr_en_ring_3
correr_en_ring_3:
    push rbx
    push rbp
    push r12
    push r13
    push r14
    push r15
    mov [pila_del_kernel], rsp
    push 0x1B
    push rsi
    push 0x202
    push 0x23
    push rdi
    iretq

.global volver_al_kernel
volver_al_kernel:
    mov rsp, [pila_del_kernel]
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbp
    pop rbx
    sti
    ret

.section .rodata
.align 8
.global puertas
puertas:
.irp numero, 0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,128
    .quad puerta_\numero
.endr

.section .bss
.align 16
pila_del_kernel: .skip 16
.skip 32768
.global pila_de_timbres_fin
pila_de_timbres_fin:
