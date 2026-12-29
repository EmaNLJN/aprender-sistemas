// El mapa de «Cada uno en su mundo», con páginas de 2 MB: 512 lugares alcanzan para 1 GB.
use crate::tu_kernel::permisos_de_pagina;
use core::arch::asm;

#[repr(C, align(4096))]
struct Mapa([u64; 512]);

static mut PISO_4: Mapa = Mapa([0; 512]);
static mut PISO_3: Mapa = Mapa([0; 512]);
static mut PISO_2: Mapa = Mapa([0; 512]);

pub fn usar_tu_mapa() {
    const PAGINA_GRANDE: u64 = 128;
    unsafe {
        for pagina in 0..512 {
            let permisos = permisos_de_pagina(pagina);
            if permisos != 0 {
                PISO_2.0[pagina] = pagina as u64 * 2097152 + PAGINA_GRANDE + permisos;
            }
        }
        PISO_3.0[0] = &raw const PISO_2 as u64 + 7;
        PISO_4.0[0] = &raw const PISO_3 as u64 + 7;
        asm!("mov cr3, {}", in(reg) &raw const PISO_4 as u64);
    }
}
