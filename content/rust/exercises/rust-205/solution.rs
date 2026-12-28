fn esta(letra: &[char], padre: &[usize], fin: &[bool], palabra: &[char]) -> bool {
    let mut nodo = 0;
    let mut sigue = true;
    for i in 0..palabra.len() {
        let mut proximo = 0;
        for j in 1..letra.len() {
            if padre[j] == nodo && letra[j] == palabra[i] {
                proximo = j;
            }
        }
        if proximo == 0 {
            sigue = false;
        }
        nodo = proximo;
    }
    sigue && fin[nodo]
}