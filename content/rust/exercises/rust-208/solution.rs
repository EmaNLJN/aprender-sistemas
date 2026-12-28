fn huella(datos: &[i32]) -> i32 {
    let mut huella = 7;
    for i in 0..datos.len() {
        huella = (huella * 31 + datos[i]) % 1009;
    }
    huella
}