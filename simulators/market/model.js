export function market(d,s,p){const price=(60+d-s)/3;return {price,quantity:20+s+price,demand:Math.max(0,80+d-2*p),supply:Math.max(0,20+s+p)};}
