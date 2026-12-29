use std::collections::HashSet;

fn primer_repetido(numeros: &[i32]) -> i32 {
    let mut vistos = HashSet::new();
    for numero in numeros {
        if !vistos.insert(*numero) {
            return *numero;
        }
    }
    -1
}