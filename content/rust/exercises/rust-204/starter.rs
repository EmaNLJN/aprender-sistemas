fn en_comun(una: &[char], otra: &[char]) -> usize {
    let mut i = 0;
    while i < una.len() && i < otra.len() && una[i] == otra[i] {
        i = i + 1;
    }
    i
}

fn letras_del_arbol(palabras: &[Vec<char>]) -> usize {
    let mut letras = palabras[0].len();
    todo!("sumar lo que agrega cada una de las demás");
    letras
}