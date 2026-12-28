fn quedan(padre: &[usize], fin: &[bool]) -> i32 {
    let mut hijos = vec![0; padre.len()];
    for i in 1..padre.len() {
        hijos[padre[i]] = hijos[padre[i]] + 1;
    }
    let mut cuantos = 0;
    todo!("¿qué lugares tienen que quedar?");
    cuantos
}