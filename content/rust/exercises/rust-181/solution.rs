fn recorrer_cueva(cueva: &[i32]) -> Vec<i32> {
    let mut visitadas: Vec<i32> = Vec::new();
    let mut pila = vec![0];
    while pila.len() > 0 {
        let lugar = pila[pila.len() - 1];
        pila.pop();
        if lugar < cueva.len() && cueva[lugar] != 0 {
            visitadas.push(cueva[lugar]);
            pila.push(2 * lugar + 2);
            pila.push(2 * lugar + 1);
        }
    }
    visitadas
}