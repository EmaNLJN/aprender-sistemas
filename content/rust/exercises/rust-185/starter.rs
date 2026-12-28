fn donde_va(arbol: &[i32], numero: i32) -> usize {
    let mut lugar = 0;
    while lugar < arbol.len() && arbol[lugar] != 0 && arbol[lugar] != numero {
        todo!("bajar a la izquierda o a la derecha")
    }
    lugar
}