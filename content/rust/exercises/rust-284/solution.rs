fn prender(tablero: u32, luz: u32) -> u32 {
    tablero | (1 << luz)
}

fn esta_prendida(tablero: u32, luz: u32) -> bool {
    tablero & (1 << luz) != 0
}