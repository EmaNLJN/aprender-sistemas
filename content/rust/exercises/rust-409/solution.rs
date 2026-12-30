fn esta_ordenado(numero: &[i32], izquierda: &[usize], derecha: &[usize]) -> bool {
    let mut menor_de_abajo = numero.to_vec();
    let mut mayor_de_abajo = numero.to_vec();
    for cartel in (1..numero.len()).rev() {
        let a_la_izquierda = izquierda[cartel];
        if a_la_izquierda != 0 {
            if mayor_de_abajo[a_la_izquierda] >= numero[cartel] {
                return false;
            }
            menor_de_abajo[cartel] = menor_de_abajo[a_la_izquierda];
        }
        let a_la_derecha = derecha[cartel];
        if a_la_derecha != 0 {
            if menor_de_abajo[a_la_derecha] <= numero[cartel] {
                return false;
            }
            mayor_de_abajo[cartel] = mayor_de_abajo[a_la_derecha];
        }
    }
    true
}
