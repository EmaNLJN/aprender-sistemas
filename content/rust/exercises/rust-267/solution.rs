fn primer_reinicio(tabla: &[bool; 16], fallas: &[usize]) -> Option<usize> {
    for i in 0..fallas.len() {
        if !tabla[fallas[i]] && !tabla[8] {
            return Some(i);
        }
    }
    None
}

// Ya está hecha: arma la tabla, con true en los timbres que el kernel preparó. La usan las pruebas.
fn preparados(numeros: &[usize]) -> [bool; 16] {
    let mut tabla = [false; 16];
    for numero in numeros {
        tabla[*numero] = true;
    }
    tabla
}