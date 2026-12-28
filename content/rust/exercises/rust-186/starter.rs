fn agregar(arbol: &[i32], numero: i32) -> Vec<i32> {
    let mut nuevo = arbol.to_vec();
    let mut lugar = 0;
    while lugar < nuevo.len() && nuevo[lugar] != 0 && nuevo[lugar] != numero {
        if numero < nuevo[lugar] {
            lugar = 2 * lugar + 1;
        } else {
            lugar = 2 * lugar + 2;
        }
    }
    todo!("alargar la lista si hace falta, y guardar el número");
    nuevo
}