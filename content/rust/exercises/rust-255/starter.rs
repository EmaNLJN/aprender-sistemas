fn desplazar(pantalla: &mut [u8], ancho: usize) {
    let total = pantalla.len();
    for i in (0..total - ancho).rev() {
        pantalla[i] = pantalla[i + ancho];
    }
    for i in total - ancho..total {
        pantalla[i] = b' ';
    }
}