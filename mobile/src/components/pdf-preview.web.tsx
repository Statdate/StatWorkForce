export default function PdfPreview({uri}:{uri:string}){
  return <iframe title="Credential PDF" src={uri} style={{height:"100%",width:"100%",border:0}}/>;
}
