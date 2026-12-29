// La tabla de «Quién manda»: un renglón por cada terreno, con los permisos que calcula tu función.
use crate::tu_kernel::permisos;
use core::arch::asm;

unsafe extern "C" {
    static pila_de_timbres_fin: u8;
}

static mut TABLA: [u64; 7] = [0; 7];
static mut PILAS: [u32; 26] = [0; 26];

#[repr(C, packed)]
pub struct Direccion {
    pub largo: u16,
    pub desde: u64,
}

fn renglon(acceso: u8, opciones: u64) -> u64 {
    0xFFFF | (acceso as u64) << 40 | opciones << 48
}

pub fn cargar() {
    unsafe {
        // Cuando suena un timbre en ring 3, el procesador saca de acá qué pila usar en ring 0.
        let pila = &raw const pila_de_timbres_fin as u64;
        PILAS[1] = pila as u32;
        PILAS[2] = (pila >> 32) as u32;
        PILAS[25] = 104 << 16;
        let pilas = &raw const PILAS as u64;

        TABLA[1] = renglon(permisos(0, true), 0xAF);
        TABLA[2] = renglon(permisos(0, false), 0xCF);
        TABLA[3] = renglon(permisos(3, false), 0xCF);
        TABLA[4] = renglon(permisos(3, true), 0xAF);
        TABLA[5] = 103 | (pilas & 0xFFFFFF) << 16 | 0x89 << 40 | (pilas >> 24 & 0xFF) << 56;
        TABLA[6] = pilas >> 32;

        let direccion = Direccion {
            largo: 55,
            desde: &raw const TABLA as u64,
        };
        asm!(
            "lgdt [{direccion}]",
            "push 0x08",
            "lea {aux}, [rip + 2f]",
            "push {aux}",
            "retfq",
            "2:",
            "mov ds, {datos:x}",
            "mov es, {datos:x}",
            "mov ss, {datos:x}",
            "ltr {tarea:x}",
            direccion = in(reg) &direccion,
            aux = out(reg) _,
            datos = in(reg) 0x10,
            tarea = in(reg) 0x28,
        );
    }
}

pub fn ring() -> u64 {
    let quien: u64;
    unsafe { asm!("mov {}, cs", out(reg) quien) }
    quien % 4
}
