fn donde_va(arbol: &[i32], numero: i32) -> usize {
    let mut lugar = 0;
    while lugar < arbol.len() && arbol[lugar] != 0 && arbol[lugar] != numero {
        if numero < arbol[lugar] {
            lugar = 2 * lugar + 1;
        } else {
            lugar = 2 * lugar + 2;
        }
    }
    lugar
}