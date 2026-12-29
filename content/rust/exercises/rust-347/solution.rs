fn con_puntos(numero: u64) -> String {
    let cifras = numero.to_string();
    let mut faltan = cifras.len();
    let mut salida = String::new();
    for cifra in cifras.chars() {
        if !salida.is_empty() && faltan % 3 == 0 {
            salida.push('.');
        }
        salida.push(cifra);
        faltan = faltan - 1;
    }
    salida
}