struct Ventana {
    casa: usize,
    desde: usize,
}

fn leer(ventana: &Ventana, archivo: &[u32], direccion: usize) -> u32 {
    let letra = direccion - ventana.casa;
    if letra >= archivo.len() {
        return 0;
    }
    archivo[letra]
}