fn poner_letra(pantalla: &mut [u8], lugar: usize, letra: u8, color: u8) {
    pantalla[lugar * 2] = letra;
    pantalla[lugar * 2 + 1] = color;
}